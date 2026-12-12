const crypto = require('crypto');
const express = require('express');
const db = require('../../config/db');
const { authenticateToken, requireRole } = require('../../middleware/auth');
const { uploadImage } = require('../../middleware/upload');
const { calculatePayoutBatch, releasePayoutBatch } = require('../../ledger/ledgerService');
const { launchVotingCalls, sendBulkSmsAndVoice } = require('../../telephony/telephonyService');
const { emitGroupEvent } = require('../sync/syncService');

const router = express.Router();

router.use(authenticateToken, requireRole('leader'));

async function buildLeaderVote(client, voteRow, totalMembers) {
    if (!voteRow) return null;
    const respRes = await client.query(
        'SELECT user_id, choice, channel, call_status, voted_at FROM vote_responses WHERE vote_id = $1',
        [voteRow.vote_id]
    );
    const votesByMember = {};
    let yesCount = 0;
    let noCount = 0;
    for (const r of respRes.rows) {
        votesByMember[r.user_id] = r.choice;
        if (r.choice === 'YES') yesCount += 1;
        if (r.choice === 'NO') noCount += 1;
    }
    return {
        id: voteRow.vote_id,
        orderRef: voteRow.order_id || '',
        voteType: voteRow.vote_type,
        title: voteRow.question,
        question: voteRow.question,
        language: voteRow.language,
        status: voteRow.status,
        majorityReached: voteRow.status === 'passed',
        yesCount,
        noCount,
        pendingCount: Math.max(0, totalMembers - yesCount - noCount),
        totalMembers,
        votesByMember,
        responses: respRes.rows,
        createdAt: voteRow.created_at,
    };
}

async function allocateOrderToSakhis(client, gid, order) {
    const membersRes = await client.query(
        `SELECT sp.user_id, sp.work_duration
         FROM sakhi_profiles sp
         WHERE sp.gid = $1
         ORDER BY sp.user_id ASC`,
        [gid]
    );
    const members = membersRes.rows;
    if (members.length === 0) return [];

    const totalQty = Math.max(1, Number(order.quantity) || members.length);
    const baseShare = Math.floor(totalQty / members.length);
    let remainder = totalQty % members.length;
    const out = [];

    for (const m of members) {
        const units = baseShare + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;

        await client.query(
            `INSERT INTO sakhi_current_status (user_id, gid, current_task_id, assigned_units, completed_units, percent_completed, remaining_duration, last_update_channel, updated_at)
             VALUES ($1, $2, $3, $4, 0, 0, $5, 'App', NOW())
             ON CONFLICT (user_id) DO UPDATE
             SET current_task_id = EXCLUDED.current_task_id,
                 assigned_units = EXCLUDED.assigned_units,
                 completed_units = 0,
                 percent_completed = 0,
                 remaining_duration = EXCLUDED.remaining_duration,
                 updated_at = NOW()`,
            [m.user_id, gid, order.order_id, units, m.work_duration]
        );

        await client.query(
            `INSERT INTO sakhi_history (user_id, gid, task_id, task_type, time_taken, payment_status)
             VALUES ($1, $2, $3, $4, $5, 'pending')
             ON CONFLICT (user_id, task_id) DO NOTHING`,
            [m.user_id, gid, order.order_id, order.task_type, m.work_duration]
        );

        out.push({ userId: m.user_id, assignedUnits: units });
    }
    return out;
}

// GET /api/leader/dashboard
router.get('/dashboard', async (req, res) => {
    try {
        const gid = req.user.gid;
        if (!gid) {
            return res.status(404).json({ error: 'No SHG group associated with this Leader.' });
        }

        const groupRes = await db.query(
            `SELECT g.gid, g.group_name, g.group_work, g.category, g.cover_image_url,
                    g.per_person_daily_wage, g.margin_percent, g.travel_expense,
                    g.initial_payment_percent, g.upi_id, g.upi_qr_url,
                    g.happiness_score, g.total_ratings,
                    u.name AS leader_name, u.phone_number AS phone, u.email_id AS email, u.address, u.pincode
             FROM shg_groups g
             JOIN users u ON u.id = g.leader_id
             WHERE g.gid = $1`,
            [gid]
        );
        const g = groupRes.rows[0];

        const unavailableRes = await db.query(
            `SELECT TO_CHAR(unavailable_date, 'YYYY-MM-DD') AS date_str, reason, order_id
             FROM shg_unavailable_dates
             WHERE gid = $1
             ORDER BY unavailable_date ASC`,
            [gid]
        );

        const membersRes = await db.query(
            `SELECT u.id, u.name, u.phone_number, sp.work, sp.work_duration, sp.happiness_score,
                    scs.current_task_id, scs.assigned_units, scs.completed_units, scs.percent_completed,
                    scs.sharing, scs.remaining_duration, scs.last_update_channel
             FROM sakhi_profiles sp
             JOIN users u ON u.id = sp.user_id
             LEFT JOIN sakhi_current_status scs ON scs.user_id = u.id
             WHERE sp.gid = $1
             ORDER BY u.name ASC`,
            [gid]
        );

        const ordersRes = await db.query(
            'SELECT * FROM orders WHERE gid = $1 ORDER BY created_at DESC',
            [gid]
        );

        const voteRes = await db.query(
            `SELECT * FROM votes
             WHERE gid = $1 AND status IN ('active', 'passed')
             ORDER BY created_at DESC
             LIMIT 1`,
            [gid]
        );
        const activeVote = await buildLeaderVote(db, voteRes.rows[0], membersRes.rows.length);

        const sharedRes = await db.query(
            `SELECT ws.*, uf.name AS from_name, ut.name AS to_name
             FROM work_sharing ws
             JOIN users uf ON uf.id = ws.from_id
             JOIN users ut ON ut.id = ws.to_id
             WHERE ws.gid = $1
             ORDER BY ws.created_at DESC`,
            [gid]
        );

        const batchesRes = await db.query(
            'SELECT * FROM payout_batches WHERE gid = $1 ORDER BY created_at DESC',
            [gid]
        );

        let latestTransactions = [];
        if (batchesRes.rows.length > 0) {
            const txRes = await db.query(
                `SELECT lt.*, u.name
                 FROM ledger_transactions lt
                 JOIN users u ON u.id = lt.user_id
                 WHERE lt.batch_id = $1
                 ORDER BY lt.tx_id ASC`,
                [batchesRes.rows[0].batch_id]
            );
            latestTransactions = txRes.rows;
        }

        const minutesRes = await db.query(
            `SELECT minute_id AS id, transcript, language, discard_raw_audio AS "discardRawAudio", created_at AS "recordedAt"
             FROM spoken_minutes
             WHERE gid = $1
             ORDER BY created_at DESC`,
            [gid]
        );

        const broadcastsRes = await db.query(
            `SELECT broadcast_id AS id, title, message, channel, target_ids AS "targetIds", created_at AS "sentAt"
             FROM broadcast_messages
             WHERE gid = $1
             ORDER BY created_at DESC`,
            [gid]
        );

        const latestOrder = ordersRes.rows[0] || null;
        const latestBatch = batchesRes.rows[0] || null;

        return res.json({
            groupInfo: g
                ? {
                      gid: g.gid,
                      groupName: g.group_name,
                      workGroupCanDo: g.group_work,
                      category: g.category,
                      coverImageUrl: g.cover_image_url,
                      perPersonDailyWage: Number(g.per_person_daily_wage),
                      marginPercent: Number(g.margin_percent),
                      travelExpense: Number(g.travel_expense),
                      initialPaymentPercent: Number(g.initial_payment_percent),
                      upiId: g.upi_id,
                      upiQrUrl: g.upi_qr_url,
                      happinessScore: Number(g.happiness_score),
                      totalRatings: g.total_ratings,
                      leaderName: g.leader_name,
                      phone: g.phone,
                      email: g.email,
                      address: g.address,
                      pincode: g.pincode,
                  }
                : null,
            unavailableDates: unavailableRes.rows,
            members: membersRes.rows.map((m) => ({
                id: m.id,
                name: m.name,
                phoneNumber: m.phone_number,
                work: m.work,
                workDuration: m.work_duration,
                happinessScore: Number(m.happiness_score),
                currentTaskId: m.current_task_id,
                assignedUnits: m.assigned_units ?? 0,
                completedUnits: m.completed_units ?? 0,
                percentCompleted: Number(m.percent_completed ?? 0),
                sharing: Boolean(m.sharing),
                remainingDuration: m.remaining_duration || '—',
                lastUpdateChannel: m.last_update_channel || 'App',
            })),
            orders: ordersRes.rows,
            activeOrder: latestOrder
                ? {
                      orderId: latestOrder.order_id,
                      title: latestOrder.title,
                      taskType: latestOrder.task_type,
                      quantity: latestOrder.quantity,
                      bookedDates: latestOrder.booked_dates || [],
                      workersBooked: latestOrder.workers_booked,
                      materialCost: Number(latestOrder.material_cost),
                      labourCost: Number(latestOrder.labour_cost),
                      marginPercent: Number(latestOrder.margin_percent),
                      quotePerUnit: Number(latestOrder.unit_quote),
                      totalPrice: Number(latestOrder.total_price),
                      totalValue:
                          Number(latestOrder.total_price) ||
                          Number((Number(latestOrder.unit_quote) * latestOrder.quantity).toFixed(2)),
                      initialAmount: Number(latestOrder.initial_amount),
                      remainingAmount: Number(latestOrder.remaining_amount),
                      amountPaid: Number(latestOrder.amount_paid),
                      initialPaymentStatus: latestOrder.initial_payment_status,
                      initialPaymentUtr: latestOrder.initial_payment_utr,
                      finalPaymentStatus: latestOrder.final_payment_status,
                      finalPaymentUtr: latestOrder.final_payment_utr,
                      deliveryStatus: latestOrder.delivery_status,
                      stage: latestOrder.status,
                      status: latestOrder.status,
                      qcPassed: latestOrder.qc_passed,
                      qcChecklist: latestOrder.qc_checklist,
                      rawMaterialOrdered: latestOrder.raw_material_triggered,
                  }
                : null,
            activeVote,
            sharedWork: sharedRes.rows.map((r) => ({
                fromId: r.from_id,
                fromName: r.from_name,
                toId: r.to_id,
                toName: r.to_name,
                sharedTaskId: r.shared_task_id,
                amountOfWorkShared: r.amount_of_work_shared,
                moneyValueOfShare: Number(r.money_value_of_share),
                percentTaskCompleted: Number(r.percent_task_completed),
            })),
            payoutBatches: batchesRes.rows,
            payoutBatch: latestBatch
                ? {
                      id: latestBatch.batch_id,
                      orderId: latestBatch.order_id,
                      splitPolicy: latestBatch.split_policy === 'equal' ? 'Equal Split' : 'Piece-Rate',
                      totalPool: Number(latestBatch.total_pool),
                      voteId: latestBatch.vote_id,
                      status: latestBatch.status.toUpperCase(),
                      releasedAt: latestBatch.released_at,
                      transactions: latestTransactions,
                  }
                : null,
            spokenMinutes: minutesRes.rows,
            announcements: broadcastsRes.rows,
        });
    } catch (err) {
        console.error('[Leader Dashboard Error]', err);
        return res.status(500).json({ error: 'Failed to load Leader dashboard.' });
    }
});

// PATCH /api/leader/group-settings
router.patch('/group-settings', async (req, res) => {
    try {
        const gid = req.user.gid;
        const {
            perPersonDailyWage,
            marginPercent,
            travelExpense,
            initialPaymentPercent,
            upiId,
            category = 'service',
        } = req.body || {};

        const normalizedCategory = category === 'product' ? 'product' : 'service';

        const upRes = await db.query(
            `UPDATE shg_groups
             SET per_person_daily_wage = COALESCE($1, per_person_daily_wage),
                 margin_percent = COALESCE($2, margin_percent),
                 travel_expense = COALESCE($3, travel_expense),
                 initial_payment_percent = COALESCE($4, initial_payment_percent),
                 upi_id = COALESCE($5, upi_id),
                 category = $6
             WHERE gid = $7
             RETURNING *`,
            [
                perPersonDailyWage !== undefined ? Number(perPersonDailyWage) : null,
                marginPercent !== undefined ? Number(marginPercent) : null,
                travelExpense !== undefined ? Number(travelExpense) : null,
                initialPaymentPercent !== undefined ? Number(initialPaymentPercent) : null,
                upiId !== undefined ? String(upiId).trim() : null,
                normalizedCategory,
                gid,
            ]
        );

        return res.json({ group: upRes.rows[0] });
    } catch (err) {
        console.error('[Leader Group Settings Error]', err);
        return res.status(500).json({ error: 'Failed to update group settings.' });
    }
});

// POST /api/leader/group-settings/upload
router.post(
    '/group-settings/upload',
    (req, res, next) => {
        uploadImage.fields([
            { name: 'upi_qr', maxCount: 1 },
            { name: 'cover_image', maxCount: 1 },
        ])(req, res, (err) => {
            if (err) return res.status(400).json({ error: err.message });
            return next();
        });
    },
    async (req, res) => {
        try {
            const gid = req.user.gid;
            const qrFile = req.files?.upi_qr?.[0];
            const coverFile = req.files?.cover_image?.[0];

            if (!qrFile && !coverFile) {
                return res.status(400).json({ error: 'Upload upi_qr or cover_image file.' });
            }

            const upRes = await db.query(
                `UPDATE shg_groups
                 SET upi_qr_url = COALESCE($1, upi_qr_url),
                     cover_image_url = COALESCE($2, cover_image_url)
                 WHERE gid = $3
                 RETURNING upi_qr_url, cover_image_url`,
                [
                    qrFile ? `/uploads/${qrFile.filename}` : null,
                    coverFile ? `/uploads/${coverFile.filename}` : null,
                    gid,
                ]
            );

            return res.json(upRes.rows[0]);
        } catch (err) {
            console.error('[Leader Media Upload Error]', err);
            return res.status(500).json({ error: 'Failed to upload group media.' });
        }
    }
);

// POST /api/leader/unavailable-dates
router.post('/unavailable-dates', async (req, res) => {
    try {
        const gid = req.user.gid;
        const dateStr = String(req.body?.date || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            return res.status(400).json({ error: 'Valid YYYY-MM-DD date is required.' });
        }

        await db.query(
            `INSERT INTO shg_unavailable_dates (gid, unavailable_date, reason)
             VALUES ($1, $2::date, 'leader_blocked')
             ON CONFLICT (gid, unavailable_date) DO NOTHING`,
            [gid, dateStr]
        );
        return res.status(201).json({ date: dateStr, reason: 'leader_blocked' });
    } catch (err) {
        console.error('[Block Date Error]', err);
        return res.status(500).json({ error: 'Failed to block unavailable date.' });
    }
});

// DELETE /api/leader/unavailable-dates/:date
router.delete('/unavailable-dates/:date', async (req, res) => {
    try {
        const gid = req.user.gid;
        const dateStr = String(req.params.date || '').trim();
        const existing = await db.query(
            'SELECT reason FROM shg_unavailable_dates WHERE gid = $1 AND unavailable_date = $2::date',
            [gid, dateStr]
        );
        if (existing.rows.length === 0) {
            return res.status(404).json({ error: 'Date not found in unavailable list.' });
        }
        if (existing.rows[0].reason === 'order_booked') {
            return res.status(403).json({ error: 'Cannot unblock a date locked by an accepted order.' });
        }

        await db.query(
            "DELETE FROM shg_unavailable_dates WHERE gid = $1 AND unavailable_date = $2::date AND reason = 'leader_blocked'",
            [gid, dateStr]
        );
        return res.json({ deleted: dateStr });
    } catch (err) {
        console.error('[Unblock Date Error]', err);
        return res.status(500).json({ error: 'Failed to unblock date.' });
    }
});

// POST /api/leader/orders
router.post('/orders', async (req, res) => {
    try {
        const gid = req.user.gid;
        const {
            title = 'Bulk SHG Order',
            taskType = 'Production',
            quantity,
            materialCost = 0,
            labourCost = 0,
            marginPercent = 20,
            status = 'pending_leader_review',
        } = req.body || {};

        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty <= 0) {
            return res.status(400).json({ error: 'Positive integer quantity is required.' });
        }

        const mat = Number(materialCost) || 0;
        const lab = Number(labourCost) || 0;
        const margin = Number(marginPercent) || 0;
        const unitQuote = Number(((mat + lab) * (1 + margin / 100)).toFixed(2));
        const totalPrice = Number((unitQuote * qty).toFixed(2));
        const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

        const insertRes = await db.query(
            `INSERT INTO orders (
                order_id, gid, title, task_type, quantity,
                material_cost, labour_cost, margin_percent, unit_quote, total_price, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING *`,
            [orderId, gid, title, taskType, qty, mat, lab, margin, unitQuote, totalPrice, status]
        );

        const order = insertRes.rows[0];
        emitGroupEvent(gid, 'ORDER_UPDATED', order);
        return res.status(201).json({ order });
    } catch (err) {
        console.error('[Create Order Error]', err);
        return res.status(500).json({ error: 'Failed to create order.' });
    }
});

// POST /api/leader/orders/:orderId/accept
router.post('/orders/:orderId/accept', async (req, res) => {
    const { orderId } = req.params;
    const gid = req.user.gid;

    try {
        const updatedOrder = await db.withTransaction(async (client) => {
            const voteRes = await client.query(
                `SELECT * FROM votes
                 WHERE gid = $1 AND order_id = $2 AND vote_type = 'order_accept' AND status = 'passed'
                 ORDER BY created_at DESC
                 LIMIT 1`,
                [gid, orderId]
            );
            if (voteRes.rows.length === 0) {
                const err = new Error('Majority worker vote must pass before accepting the order.');
                err.statusCode = 403;
                throw err;
            }

            await client.query('SELECT * FROM shg_groups WHERE gid = $1 FOR UPDATE', [gid]);

            const orderRes = await client.query(
                'SELECT * FROM orders WHERE order_id = $1 AND gid = $2 FOR UPDATE',
                [orderId, gid]
            );
            if (orderRes.rows.length === 0) {
                const err = new Error('Order not found.');
                err.statusCode = 404;
                throw err;
            }
            const order = orderRes.rows[0];
            const bookedDates = Array.isArray(order.booked_dates) ? order.booked_dates : [];

            if (bookedDates.length > 0) {
                const conflictRes = await client.query(
                    `SELECT TO_CHAR(unavailable_date, 'YYYY-MM-DD') AS d
                     FROM shg_unavailable_dates
                     WHERE gid = $1 AND unavailable_date = ANY($2::date[])`,
                    [gid, bookedDates]
                );
                if (conflictRes.rows.length > 0) {
                    const err = new Error(
                        `Cannot accept order; date conflict on ${conflictRes.rows.map((r) => r.d).join(', ')}`
                    );
                    err.statusCode = 409;
                    throw err;
                }

                for (const d of bookedDates) {
                    await client.query(
                        `INSERT INTO shg_unavailable_dates (gid, unavailable_date, reason, order_id)
                         VALUES ($1, $2::date, 'order_booked', $3)`,
                        [gid, d, orderId]
                    );
                }
            }

            const upRes = await client.query(
                `UPDATE orders
                 SET status = 'awaiting_initial_payment',
                     initial_payment_status = 'pending',
                     updated_at = NOW()
                 WHERE order_id = $1
                 RETURNING *`,
                [orderId]
            );
            return upRes.rows[0];
        });

        emitGroupEvent(gid, 'ORDER_ACCEPTED_PAYMENT_UNLOCKED', updatedOrder);
        return res.json({ order: updatedOrder });
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Accept Order Error]', err);
        return res.status(500).json({ error: 'Failed to accept order.' });
    }
});

// POST /api/leader/orders/:orderId/confirm-payment
router.post('/orders/:orderId/confirm-payment', async (req, res) => {
    const { orderId } = req.params;
    const gid = req.user.gid;
    const stage = String(req.body?.stage || '').toLowerCase();

    if (stage !== 'initial' && stage !== 'final') {
        return res.status(400).json({ error: "stage must be 'initial' or 'final'." });
    }

    try {
        const result = await db.withTransaction(async (client) => {
            const orderRes = await client.query(
                'SELECT * FROM orders WHERE order_id = $1 AND gid = $2 FOR UPDATE',
                [orderId, gid]
            );
            if (orderRes.rows.length === 0) {
                const err = new Error('Order not found.');
                err.statusCode = 404;
                throw err;
            }
            const order = orderRes.rows[0];

            if (stage === 'initial') {
                const initialAmt = Number(order.initial_amount) || 0;
                const totalPrice = Number(order.total_price) || 0;
                const remaining = Math.max(0, Number((totalPrice - initialAmt).toFixed(2)));

                const upRes = await client.query(
                    `UPDATE orders
                     SET initial_payment_status = 'verified',
                         amount_paid = $1,
                         remaining_amount = $2,
                         status = 'in_production',
                         delivery_status = 'scheduled',
                         updated_at = NOW()
                     WHERE order_id = $3
                     RETURNING *`,
                    [initialAmt, remaining, orderId]
                );

                const allocations = await allocateOrderToSakhis(client, gid, upRes.rows[0]);
                return { order: upRes.rows[0], allocations };
            }

            const totalPrice = Number(order.total_price) || 0;
            const upRes = await client.query(
                `UPDATE orders
                 SET final_payment_status = 'verified',
                     amount_paid = $1,
                     remaining_amount = 0,
                     status = 'distributing_payouts',
                     updated_at = NOW()
                 WHERE order_id = $2
                 RETURNING *`,
                [totalPrice, orderId]
            );
            return { order: upRes.rows[0], allocations: [] };
        });

        emitGroupEvent(gid, 'ORDER_UPDATED', result.order);
        emitGroupEvent(gid, 'PROGRESS_UPDATED', { orderId, allocations: result.allocations });
        return res.json(result);
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Confirm Payment Error]', err);
        return res.status(500).json({ error: 'Failed to confirm payment.' });
    }
});

// PATCH /api/leader/orders/:orderId/status
router.patch('/orders/:orderId/status', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { status, deliveryStatus } = req.body || {};
        if (!status && !deliveryStatus) {
            return res.status(400).json({ error: 'status or deliveryStatus is required.' });
        }

        const orderRes = await db.query('SELECT * FROM orders WHERE order_id = $1 AND gid = $2', [
            orderId,
            req.user.gid,
        ]);
        if (orderRes.rows.length === 0) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        if (status === 'Dispatched' && !orderRes.rows[0].qc_passed) {
            return res.status(400).json({
                error: '10-Point Quality Gate must pass before moving order to Dispatched.',
            });
        }

        const unlockFinal = status === 'awaiting_final_payment';
        const updatedRes = await db.query(
            `UPDATE orders
             SET status = COALESCE($1, status),
                 delivery_status = COALESCE($2, delivery_status),
                 final_payment_status = CASE WHEN $3 THEN 'pending' ELSE final_payment_status END,
                 updated_at = NOW()
             WHERE order_id = $4
             RETURNING *`,
            [status || null, deliveryStatus || null, unlockFinal, orderId]
        );
        emitGroupEvent(req.user.gid, 'ORDER_UPDATED', updatedRes.rows[0]);
        return res.json({ order: updatedRes.rows[0] });
    } catch (err) {
        console.error('[Order Status Error]', err);
        return res.status(500).json({ error: 'Failed to update order status.' });
    }
});

// POST /api/leader/orders/:orderId/allocate
router.post('/orders/:orderId/allocate', async (req, res) => {
    try {
        const { orderId } = req.params;
        const gid = req.user.gid;

        const allocations = await db.withTransaction(async (client) => {
            const orderRes = await client.query(
                'SELECT * FROM orders WHERE order_id = $1 AND gid = $2 FOR UPDATE',
                [orderId, gid]
            );
            if (orderRes.rows.length === 0) {
                const err = new Error('Order not found.');
                err.statusCode = 404;
                throw err;
            }
            const out = await allocateOrderToSakhis(client, gid, orderRes.rows[0]);
            if (out.length === 0) {
                const err = new Error('No Sakhis in this group to allocate units to.');
                err.statusCode = 400;
                throw err;
            }
            return out;
        });

        emitGroupEvent(gid, 'PROGRESS_UPDATED', { orderId, allocations });
        return res.json({ orderId, allocations });
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Allocate Order Error]', err);
        return res.status(500).json({ error: 'Failed to allocate order units.' });
    }
});

// PATCH /api/leader/orders/:orderId/qc
router.patch('/orders/:orderId/qc', async (req, res) => {
    try {
        const { orderId } = req.params;
        const { qcChecklist = [], qcPassed = false } = req.body || {};

        const updatedRes = await db.query(
            `UPDATE orders
             SET qc_checklist = $1::jsonb,
                 qc_passed = $2,
                 delivery_status = CASE WHEN $2 THEN 'quality_checked' ELSE delivery_status END,
                 updated_at = NOW()
             WHERE order_id = $3 AND gid = $4
             RETURNING *`,
            [JSON.stringify(qcChecklist), Boolean(qcPassed), orderId, req.user.gid]
        );
        if (updatedRes.rows.length === 0) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        emitGroupEvent(req.user.gid, 'ORDER_UPDATED', updatedRes.rows[0]);
        return res.json({ order: updatedRes.rows[0] });
    } catch (err) {
        console.error('[QC Update Error]', err);
        return res.status(500).json({ error: 'Failed to save QC checklist.' });
    }
});

// POST /api/leader/orders/:orderId/trigger-materials
router.post('/orders/:orderId/trigger-materials', async (req, res) => {
    try {
        const { orderId } = req.params;
        const gid = req.user.gid;

        const voteRes = await db.query(
            `SELECT * FROM votes
             WHERE gid = $1 AND order_id = $2 AND vote_type = 'order_accept' AND status = 'passed'
             LIMIT 1`,
            [gid, orderId]
        );
        if (voteRes.rows.length === 0) {
            return res.status(403).json({
                error: 'Majority order_accept vote must pass before triggering consolidated raw materials.',
            });
        }

        const updatedRes = await db.query(
            `UPDATE orders
             SET raw_material_triggered = TRUE, updated_at = NOW()
             WHERE order_id = $1 AND gid = $2
             RETURNING *`,
            [orderId, gid]
        );
        if (updatedRes.rows.length === 0) {
            return res.status(404).json({ error: 'Order not found.' });
        }

        emitGroupEvent(gid, 'ORDER_UPDATED', updatedRes.rows[0]);
        return res.json({ order: updatedRes.rows[0] });
    } catch (err) {
        console.error('[Trigger Materials Error]', err);
        return res.status(500).json({ error: 'Failed to trigger raw material order.' });
    }
});

// POST /api/leader/votes
router.post('/votes', async (req, res) => {
    try {
        const gid = req.user.gid;
        const {
            orderId = null,
            voteType = 'order_accept',
            question,
            language = 'Hindi',
        } = req.body || {};

        if (!question || !String(question).trim()) {
            return res.status(400).json({ error: 'Voting question is required.' });
        }

        const normalizedType = voteType === 'payout_release' ? 'payout_release' : 'order_accept';
        const voteId = `VOT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

        const voteRow = await db.withTransaction(async (client) => {
            const inserted = await client.query(
                `INSERT INTO votes (vote_id, gid, order_id, vote_type, question, language, status, created_by)
                 VALUES ($1, $2, $3, $4, $5, $6, 'active', $7)
                 RETURNING *`,
                [voteId, gid, orderId || null, normalizedType, String(question).trim(), language, req.user.id]
            );
            if (orderId && normalizedType === 'order_accept') {
                await client.query(
                    `UPDATE orders SET status = 'voting_in_progress', updated_at = NOW()
                     WHERE order_id = $1 AND gid = $2 AND status = 'pending_leader_review'`,
                    [orderId, gid]
                );
            }
            return inserted.rows[0];
        });

        const membersRes = await db.query(
            'SELECT u.id, u.phone_number FROM sakhi_profiles sp JOIN users u ON u.id = sp.user_id WHERE sp.gid = $1',
            [gid]
        );

        const ivrStubResponse = await launchVotingCalls({
            gid,
            voteId,
            question: voteRow.question,
            language,
            recipients: membersRes.rows,
        });

        const payload = await buildLeaderVote(db, voteRow, membersRes.rows.length);
        emitGroupEvent(gid, 'VOTE_STARTED', payload);

        return res.status(201).json({ vote: payload, ivr: ivrStubResponse });
    } catch (err) {
        console.error('[Create Vote Error]', err);
        return res.status(500).json({ error: 'Failed to launch voting campaign.' });
    }
});

// POST /api/leader/payouts/calculate
router.post('/payouts/calculate', async (req, res) => {
    try {
        const { orderId = null, splitPolicy = 'piece_rate', totalPool = 0, voteId = null, idempotencyKey } =
            req.body || {};
        const result = await calculatePayoutBatch({
            gid: req.user.gid,
            orderId,
            splitPolicy,
            totalPool,
            voteId,
            createdBy: req.user.id,
            idempotencyKey,
        });
        return res.status(result.deduplicated ? 200 : 201).json(result);
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Calculate Payout Error]', err);
        return res.status(500).json({ error: 'Failed to calculate payout batch.' });
    }
});

// POST /api/leader/payouts/:batchId/distribute
router.post('/payouts/:batchId/distribute', async (req, res) => {
    const { batchId } = req.params;
    const gid = req.user.gid;

    try {
        const result = await db.withTransaction(async (client) => {
            const batchRes = await client.query(
                'SELECT * FROM payout_batches WHERE batch_id = $1 AND gid = $2 FOR UPDATE',
                [batchId, gid]
            );
            if (batchRes.rows.length === 0) {
                const err = new Error('Payout batch not found.');
                err.statusCode = 404;
                throw err;
            }
            const batch = batchRes.rows[0];

            if (batch.order_id) {
                const ordRes = await client.query(
                    'SELECT status FROM orders WHERE order_id = $1',
                    [batch.order_id]
                );
                if (ordRes.rows[0]?.status !== 'distributing_payouts') {
                    const err = new Error(
                        'Final buyer payment must be verified (status = distributing_payouts) before distributing worker payouts.'
                    );
                    err.statusCode = 403;
                    throw err;
                }
            }

            const txRes = await client.query(
                `UPDATE ledger_transactions
                 SET disbursement_status = CASE
                         WHEN disbursement_status = 'pending' THEN 'sent_by_leader'
                         ELSE disbursement_status
                     END,
                     sent_at = COALESCE(sent_at, NOW())
                 WHERE batch_id = $1
                 RETURNING *`,
                [batchId]
            );

            return { batch, transactions: txRes.rows };
        });

        emitGroupEvent(gid, 'PAYOUT_SENT', result);
        return res.json(result);
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Distribute Payout Error]', err);
        return res.status(500).json({ error: 'Failed to distribute payouts.' });
    }
});

// POST /api/leader/payouts/:batchId/release
router.post('/payouts/:batchId/release', async (req, res) => {
    try {
        const result = await releasePayoutBatch({
            gid: req.user.gid,
            batchId: req.params.batchId,
        });
        emitGroupEvent(req.user.gid, 'PAYOUT_RELEASED', result.batch);
        return res.json(result);
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Release Payout Error]', err);
        return res.status(500).json({ error: 'Failed to release UPI escrow payout.' });
    }
});

// POST /api/leader/comms/broadcast
router.post('/comms/broadcast', async (req, res) => {
    try {
        const gid = req.user.gid;
        const { title = 'Group Broadcast', message, channel = 'SMS + Voice', targetIds = [] } = req.body || {};
        if (!message || !String(message).trim()) {
            return res.status(400).json({ error: 'Broadcast message is required.' });
        }

        const insertRes = await db.query(
            `INSERT INTO broadcast_messages (gid, title, message, channel, target_ids, created_by)
             VALUES ($1, $2, $3, $4, $5::jsonb, $6)
             RETURNING broadcast_id AS id, title, message, channel, target_ids AS "targetIds", created_at AS "sentAt"`,
            [gid, title, String(message).trim(), channel, JSON.stringify(targetIds), req.user.id]
        );

        const ivrStatus = await sendBulkSmsAndVoice({ gid, message, channel, recipients: targetIds });

        const broadcast = insertRes.rows[0];
        emitGroupEvent(gid, 'BROADCAST_SENT', broadcast);

        return res.status(201).json({ broadcast, ivrStatus });
    } catch (err) {
        console.error('[Broadcast Error]', err);
        return res.status(500).json({ error: 'Failed to dispatch broadcast.' });
    }
});

// POST /api/leader/comms/minutes
router.post('/comms/minutes', async (req, res) => {
    try {
        const gid = req.user.gid;
        const { transcript, language = 'Hindi', discardRawAudio = true } = req.body || {};
        if (!transcript || !String(transcript).trim()) {
            return res.status(400).json({ error: 'Consented transcript text is required.' });
        }

        const insertRes = await db.query(
            `INSERT INTO spoken_minutes (gid, transcript, language, discard_raw_audio, created_by)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING minute_id AS id, transcript, language, discard_raw_audio AS "discardRawAudio", created_at AS "recordedAt"`,
            [gid, String(transcript).trim(), language, Boolean(discardRawAudio), req.user.id]
        );

        return res.status(201).json({ minute: insertRes.rows[0] });
    } catch (err) {
        console.error('[Spoken Minutes Error]', err);
        return res.status(500).json({ error: 'Failed to save spoken minutes.' });
    }
});

// GET /api/leader/exports/ledger.csv
router.get('/exports/ledger.csv', async (req, res) => {
    try {
        const gid = req.user.gid;
        const rowsRes = await db.query(
            `SELECT o.order_id, o.title, o.status AS order_status, o.unit_quote,
                    u.id AS sakhi_id, u.name AS sakhi_name,
                    scs.assigned_units, scs.completed_units, scs.percent_completed, scs.last_update_channel,
                    COALESCE(lt.net_payable, 0) AS net_payable, COALESCE(lt.disbursement_status, 'pending') AS payout_status
             FROM sakhi_profiles sp
             JOIN users u ON u.id = sp.user_id
             LEFT JOIN sakhi_current_status scs ON scs.user_id = u.id
             LEFT JOIN orders o ON o.order_id = scs.current_task_id
             LEFT JOIN ledger_transactions lt ON lt.user_id = u.id
             WHERE sp.gid = $1
             ORDER BY u.id ASC`,
            [gid]
        );

        const headers = [
            'GroupID',
            'OrderID',
            'OrderTitle',
            'OrderStatus',
            'UnitQuoteINR',
            'SakhiID',
            'SakhiName',
            'AssignedUnits',
            'CompletedUnits',
            'PercentCompleted',
            'LastUpdateChannel',
            'NetPayableINR',
            'PayoutStatus',
        ];
        const lines = rowsRes.rows.map((r) =>
            [
                gid,
                r.order_id || '',
                r.title || '',
                r.order_status || '',
                r.unit_quote ?? '',
                r.sakhi_id,
                r.sakhi_name,
                r.assigned_units ?? 0,
                r.completed_units ?? 0,
                r.percent_completed ?? 0,
                r.last_update_channel || 'App',
                r.net_payable ?? 0,
                r.payout_status || 'pending',
            ]
                .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                .join(',')
        );

        const csv = [headers.join(','), ...lines].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="sakhisetu-ledger-${gid}.csv"`);
        return res.send(csv);
    } catch (err) {
        console.error('[CSV Export Error]', err);
        return res.status(500).json({ error: 'Failed to export CSV ledger.' });
    }
});

module.exports = router;

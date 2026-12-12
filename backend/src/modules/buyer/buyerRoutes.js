const crypto = require('crypto');
const express = require('express');
const db = require('../../config/db');
const { authenticateToken, requireRole } = require('../../middleware/auth');
const { emitGroupEvent } = require('../sync/syncService');

const router = express.Router();

router.use(authenticateToken, requireRole('buyer'));

const PAYMENT_UNLOCKED_STATUSES = new Set([
    'awaiting_initial_payment',
    'initial_payment_submitted',
    'in_production',
    'qc_and_delivery',
    'awaiting_final_payment',
    'final_payment_submitted',
    'distributing_payouts',
    'settled',
]);

// GET /api/buyer/account
router.get('/account', async (req, res) => {
    try {
        const userRes = await db.query(
            'SELECT id, name, phone_number, address, pincode FROM users WHERE id = $1 AND role = $2',
            [req.user.id, 'buyer']
        );
        if (userRes.rows.length === 0) {
            return res.status(404).json({ error: 'Buyer account not found.' });
        }
        return res.json({ account: userRes.rows[0] });
    } catch (err) {
        console.error('[Buyer Account Error]', err);
        return res.status(500).json({ error: 'Failed to load buyer account.' });
    }
});

// GET /api/buyer/groups?search=&category=&pincode=
router.get('/groups', async (req, res) => {
    try {
        const search = String(req.query.search || '').trim();
        const category = String(req.query.category || '').trim().toLowerCase();
        const pincode = String(req.query.pincode || '').trim();

        const conditions = [];
        const params = [];

        if (search) {
            params.push(`%${search}%`);
            const idx = params.length;
            conditions.push(`(g.group_name ILIKE $${idx} OR g.group_work ILIKE $${idx} OR u.pincode ILIKE $${idx})`);
        }
        if (category === 'service' || category === 'product') {
            params.push(category);
            conditions.push(`g.category = $${params.length}`);
        }
        if (pincode) {
            params.push(`${pincode}%`);
            conditions.push(`u.pincode ILIKE $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        // STRICT PRIVACY: Never return Leader's phone_number, email_id, address, upi_id, or upi_qr_url
        const groupsRes = await db.query(
            `SELECT g.gid, g.group_name, g.group_work, g.category, g.cover_image_url,
                    g.per_person_daily_wage, g.margin_percent, g.travel_expense,
                    g.initial_payment_percent, g.happiness_score, g.total_ratings,
                    u.pincode,
                    COUNT(sp.user_id)::int AS member_count
             FROM shg_groups g
             JOIN users u ON u.id = g.leader_id
             LEFT JOIN sakhi_profiles sp ON sp.gid = g.gid
             ${whereClause}
             GROUP BY g.gid, u.pincode
             ORDER BY g.happiness_score DESC, g.created_at DESC`,
            params
        );

        return res.json({ groups: groupsRes.rows });
    } catch (err) {
        console.error('[Buyer Groups List Error]', err);
        return res.status(500).json({ error: 'Failed to load SHG groups.' });
    }
});

// GET /api/buyer/groups/:gid
router.get('/groups/:gid', async (req, res) => {
    try {
        const { gid } = req.params;
        // STRICT PRIVACY: Never return Leader's personal contact or UPI info here
        const groupRes = await db.query(
            `SELECT g.gid, g.group_name, g.group_work, g.category, g.cover_image_url,
                    g.per_person_daily_wage, g.margin_percent, g.travel_expense,
                    g.initial_payment_percent, g.happiness_score, g.total_ratings,
                    u.pincode,
                    COUNT(sp.user_id)::int AS member_count
             FROM shg_groups g
             JOIN users u ON u.id = g.leader_id
             LEFT JOIN sakhi_profiles sp ON sp.gid = g.gid
             WHERE g.gid = $1
             GROUP BY g.gid, u.pincode`,
            [gid]
        );
        if (groupRes.rows.length === 0) {
            return res.status(404).json({ error: 'SHG group not found.' });
        }

        const datesRes = await db.query(
            `SELECT TO_CHAR(unavailable_date, 'YYYY-MM-DD') AS date_str, reason
             FROM shg_unavailable_dates
             WHERE gid = $1
             ORDER BY unavailable_date ASC`,
            [gid]
        );

        return res.json({
            group: groupRes.rows[0],
            unavailable_dates: datesRes.rows.map((r) => r.date_str),
            unavailable_details: datesRes.rows,
        });
    } catch (err) {
        console.error('[Buyer Group Detail Error]', err);
        return res.status(500).json({ error: 'Failed to load SHG group details.' });
    }
});

// POST /api/buyer/orders
router.post('/orders', async (req, res) => {
    const {
        gid,
        booked_dates: bookedDatesRaw,
        workers_booked: workersBookedRaw,
        notes = '',
        idempotency_key: idempotencyKeyRaw,
    } = req.body || {};

    const bookedDates = Array.isArray(bookedDatesRaw)
        ? [...new Set(bookedDatesRaw.map((d) => String(d).trim()).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort()
        : [];
    const workersBooked = Number(workersBookedRaw);

    if (!gid || bookedDates.length === 0 || !Number.isInteger(workersBooked) || workersBooked < 1) {
        return res.status(400).json({
            error: 'Valid gid, at least one YYYY-MM-DD booked_date, and integer workers_booked >= 1 are required.',
        });
    }

    const idempotencyKey = (idempotencyKeyRaw || crypto.randomUUID()).slice(0, 64);

    try {
        const order = await db.withTransaction(async (client) => {
            const existing = await client.query('SELECT * FROM orders WHERE idempotency_key = $1', [
                idempotencyKey,
            ]);
            if (existing.rows.length > 0) {
                return existing.rows[0];
            }

            const groupRes = await client.query(
                'SELECT * FROM shg_groups WHERE gid = $1 FOR UPDATE',
                [gid]
            );
            if (groupRes.rows.length === 0) {
                const err = new Error('SHG group not found.');
                err.statusCode = 404;
                throw err;
            }
            const group = groupRes.rows[0];

            const countRes = await client.query(
                'SELECT COUNT(*)::int AS member_count FROM sakhi_profiles WHERE gid = $1',
                [gid]
            );
            const memberCount = countRes.rows[0]?.member_count || 0;
            if (workersBooked > memberCount) {
                const err = new Error(
                    `Requested ${workersBooked} workers exceeds available group members (${memberCount}).`
                );
                err.statusCode = 400;
                throw err;
            }

            const conflictRes = await client.query(
                `SELECT TO_CHAR(unavailable_date, 'YYYY-MM-DD') AS d
                 FROM shg_unavailable_dates
                 WHERE gid = $1 AND unavailable_date = ANY($2::date[])`,
                [gid, bookedDates]
            );
            if (conflictRes.rows.length > 0) {
                const err = new Error(
                    `Selected date(s) unavailable: ${conflictRes.rows.map((r) => r.d).join(', ')}`
                );
                err.statusCode = 409;
                throw err;
            }

            const dailyWage = Number(group.per_person_daily_wage) || 0;
            const marginPct = Number(group.margin_percent) || 0;
            const travelExpense = Number(group.travel_expense) || 0;
            const initialPct = Number(group.initial_payment_percent) || 30;

            const baseLabour = workersBooked * bookedDates.length * dailyWage;
            const totalPrice = Number((baseLabour * (1 + marginPct / 100) + travelExpense).toFixed(2));
            const initialAmount = Math.round((totalPrice * initialPct) / 100);
            const remainingAmount = Number((totalPrice - initialAmount).toFixed(2));

            const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
            const title = `${group.group_name} • ${workersBooked} Sakhis × ${bookedDates.length} day(s)`;

            const insertRes = await client.query(
                `INSERT INTO orders (
                    order_id, gid, buyer_id, title, task_type, quantity,
                    booked_dates, workers_booked, notes,
                    labour_cost, margin_percent, unit_quote, total_price,
                    initial_payment_percent, initial_amount, remaining_amount, amount_paid,
                    initial_payment_status, final_payment_status, delivery_status,
                    status, idempotency_key
                ) VALUES (
                    $1, $2, $3, $4, $5, $6,
                    $7::jsonb, $8, $9,
                    $10, $11, $12, $13,
                    $14, $15, $16, 0,
                    'locked', 'locked', 'not_started',
                    'pending_leader_review', $17
                )
                RETURNING *`,
                [
                    orderId,
                    gid,
                    req.user.id,
                    title,
                    group.group_work,
                    workersBooked * bookedDates.length,
                    JSON.stringify(bookedDates),
                    workersBooked,
                    String(notes || '').trim(),
                    dailyWage,
                    marginPct,
                    dailyWage,
                    totalPrice,
                    initialPct,
                    initialAmount,
                    remainingAmount,
                    idempotencyKey,
                ]
            );

            return insertRes.rows[0];
        });

        emitGroupEvent(gid, 'NEW_BUYER_ORDER', order);
        return res.status(201).json({ order });
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Buyer Create Order Error]', err);
        return res.status(500).json({ error: 'Failed to place booking order.' });
    }
});

// GET /api/buyer/orders
router.get('/orders', async (req, res) => {
    try {
        const ordersRes = await db.query(
            `SELECT o.order_id, o.gid, g.group_name, g.group_work,
                    o.title, o.status, o.delivery_status, o.booked_dates, o.workers_booked,
                    o.total_price, o.amount_paid, o.remaining_amount,
                    o.initial_payment_status, o.final_payment_status,
                    o.buyer_rating, o.notes, o.created_at, o.updated_at
             FROM orders o
             JOIN shg_groups g ON g.gid = o.gid
             WHERE o.buyer_id = $1
             ORDER BY o.created_at DESC`,
            [req.user.id]
        );
        return res.json({ orders: ordersRes.rows });
    } catch (err) {
        console.error('[Buyer Orders Error]', err);
        return res.status(500).json({ error: 'Failed to load buyer orders.' });
    }
});

// GET /api/buyer/payments
router.get('/payments', async (req, res) => {
    try {
        const payRes = await db.query(
            `SELECT o.order_id, o.gid, g.group_name, o.title, o.status,
                    o.total_price, o.initial_payment_percent, o.initial_amount,
                    o.amount_paid, o.remaining_amount,
                    o.initial_payment_status, o.initial_payment_utr,
                    o.final_payment_status, o.final_payment_utr,
                    g.upi_id, g.upi_qr_url, u.phone_number AS leader_phone
             FROM orders o
             JOIN shg_groups g ON g.gid = o.gid
             JOIN users u ON u.id = g.leader_id
             WHERE o.buyer_id = $1
             ORDER BY o.created_at DESC`,
            [req.user.id]
        );

        // TWO-STAGE PRIVACY GATE: Reveal UPI QR, UPI ID, and Leader Phone ONLY after Leader accepts order
        const payments = payRes.rows.map((row) => {
            const unlocked = PAYMENT_UNLOCKED_STATUSES.has(row.status);
            return {
                order_id: row.order_id,
                gid: row.gid,
                group_name: row.group_name,
                title: row.title,
                status: row.status,
                total_price: Number(row.total_price),
                initial_payment_percent: Number(row.initial_payment_percent),
                initial_amount: Number(row.initial_amount),
                amount_paid: Number(row.amount_paid),
                remaining_amount: Number(row.remaining_amount),
                initial_payment_status: row.initial_payment_status,
                initial_payment_utr: row.initial_payment_utr,
                final_payment_status: row.final_payment_status,
                final_payment_utr: row.final_payment_utr,
                upi_id: unlocked ? row.upi_id : null,
                upi_qr_url: unlocked ? row.upi_qr_url : null,
                leader_phone: unlocked ? row.leader_phone : null,
            };
        });

        return res.json({ payments });
    } catch (err) {
        console.error('[Buyer Payments Error]', err);
        return res.status(500).json({ error: 'Failed to load buyer payments.' });
    }
});

// POST /api/buyer/orders/:orderId/pay
router.post('/orders/:orderId/pay', async (req, res) => {
    const { orderId } = req.params;
    const paymentStage = String(req.body?.paymentStage || '').toLowerCase();
    const utr = String(req.body?.utr || '').trim();

    if ((paymentStage !== 'initial' && paymentStage !== 'final') || !utr) {
        return res.status(400).json({ error: "paymentStage ('initial' | 'final') and utr are required." });
    }

    try {
        const updated = await db.withTransaction(async (client) => {
            const orderRes = await client.query(
                'SELECT * FROM orders WHERE order_id = $1 AND buyer_id = $2 FOR UPDATE',
                [orderId, req.user.id]
            );
            if (orderRes.rows.length === 0) {
                const err = new Error('Order not found.');
                err.statusCode = 404;
                throw err;
            }
            const order = orderRes.rows[0];

            if (paymentStage === 'initial') {
                if (order.status !== 'awaiting_initial_payment' && order.initial_payment_status !== 'pending') {
                    const err = new Error('Initial payment is not currently unlocked for this order.');
                    err.statusCode = 400;
                    throw err;
                }
                const upRes = await client.query(
                    `UPDATE orders
                     SET initial_payment_utr = $1,
                         initial_payment_status = 'submitted',
                         status = 'initial_payment_submitted',
                         updated_at = NOW()
                     WHERE order_id = $2
                     RETURNING *`,
                    [utr, orderId]
                );
                return upRes.rows[0];
            }

            if (order.status !== 'awaiting_final_payment' && order.final_payment_status !== 'pending') {
                const err = new Error('Final payment is not currently unlocked for this order.');
                err.statusCode = 400;
                throw err;
            }
            const upRes = await client.query(
                `UPDATE orders
                 SET final_payment_utr = $1,
                     final_payment_status = 'submitted',
                     status = 'final_payment_submitted',
                     updated_at = NOW()
                 WHERE order_id = $2
                 RETURNING *`,
                [utr, orderId]
            );
            return upRes.rows[0];
        });

        emitGroupEvent(updated.gid, 'PAYMENT_SUBMITTED', {
            orderId: updated.order_id,
            paymentStage,
            utr,
            status: updated.status,
        });
        return res.json({ order: updated });
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Buyer Pay Error]', err);
        return res.status(500).json({ error: 'Failed to submit payment UTR.' });
    }
});

// POST /api/buyer/orders/:orderId/rate
router.post('/orders/:orderId/rate', async (req, res) => {
    const { orderId } = req.params;
    const rating = Number(req.body?.rating);

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    }

    try {
        const result = await db.withTransaction(async (client) => {
            const orderRes = await client.query(
                'SELECT * FROM orders WHERE order_id = $1 AND buyer_id = $2 FOR UPDATE',
                [orderId, req.user.id]
            );
            if (orderRes.rows.length === 0) {
                const err = new Error('Order not found.');
                err.statusCode = 404;
                throw err;
            }
            const order = orderRes.rows[0];
            if (order.status !== 'settled') {
                const err = new Error('Ratings can only be submitted once the order is settled.');
                err.statusCode = 400;
                throw err;
            }
            if (order.buyer_rating !== null) {
                const err = new Error('You have already rated this order.');
                err.statusCode = 409;
                throw err;
            }

            await client.query(
                'UPDATE orders SET buyer_rating = $1, updated_at = NOW() WHERE order_id = $2',
                [rating, orderId]
            );

            const groupRes = await client.query(
                'SELECT happiness_score, total_ratings FROM shg_groups WHERE gid = $1 FOR UPDATE',
                [order.gid]
            );
            const g = groupRes.rows[0];
            const prevScore = Number(g.happiness_score) || 0;
            const prevCount = Number(g.total_ratings) || 0;
            const nextCount = prevCount + 1;
            const nextScore = Number(((prevScore * prevCount + rating) / nextCount).toFixed(2));

            await client.query(
                'UPDATE shg_groups SET happiness_score = $1, total_ratings = $2 WHERE gid = $3',
                [nextScore, nextCount, order.gid]
            );

            return { orderId, rating, happiness_score: nextScore, total_ratings: nextCount };
        });

        return res.json(result);
    } catch (err) {
        if (err.statusCode) {
            return res.status(err.statusCode).json({ error: err.message });
        }
        console.error('[Buyer Rate Error]', err);
        return res.status(500).json({ error: 'Failed to submit rating.' });
    }
});

module.exports = router;

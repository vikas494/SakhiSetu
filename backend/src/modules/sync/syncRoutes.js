const express = require('express');
const { authenticateToken } = require('../../middleware/auth');
const { addSubscriber } = require('./syncService');

const router = express.Router();

// GET /api/sync/stream/:gid
router.get('/stream/:gid', authenticateToken, (req, res) => {
    const { gid } = req.params;
    if (!gid) {
        return res.status(400).json({ error: 'Group ID (gid) is required.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: CONNECTED\n`);
    res.write(
        `data: ${JSON.stringify({ gid, userId: req.user.id, timestamp: new Date().toISOString() })}\n\n`
    );

    const remove = addSubscriber(gid, res);

    const heartbeat = setInterval(() => {
        try {
            res.write(': keep-alive\n\n');
        } catch {
            clearInterval(heartbeat);
            remove();
        }
    }, 25000);

    req.on('close', () => {
        clearInterval(heartbeat);
        remove();
    });
});

module.exports = router;

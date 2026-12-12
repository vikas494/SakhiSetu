/**
 * In-memory SSE subscriber registry keyed by Group ID (gid).
 * Broadcasts real-time events across Leader and Sakhi clients.
 */
const subscribersByGroup = new Map();

function addSubscriber(gid, res) {
    if (!subscribersByGroup.has(gid)) {
        subscribersByGroup.set(gid, new Set());
    }
    const groupSet = subscribersByGroup.get(gid);
    groupSet.add(res);

    return () => {
        groupSet.delete(res);
        if (groupSet.size === 0) {
            subscribersByGroup.delete(gid);
        }
    };
}

function emitGroupEvent(gid, eventType, payload = {}) {
    const groupSet = subscribersByGroup.get(gid);
    if (!groupSet || groupSet.size === 0) return;

    const data = JSON.stringify({
        type: eventType,
        gid,
        payload,
        timestamp: new Date().toISOString(),
    });

    for (const res of groupSet) {
        try {
            res.write(`event: ${eventType}\n`);
            res.write(`data: ${data}\n\n`);
        } catch {
            groupSet.delete(res);
        }
    }
}

module.exports = {
    addSubscriber,
    emitGroupEvent,
};

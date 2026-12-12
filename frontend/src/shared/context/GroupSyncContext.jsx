import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, getApiBaseUrl, getStoredToken, getStoredUser } from '../api/client';

const GroupSyncContext = createContext(null);

export function GroupSyncProvider({ children }) {
    const [groupInfo, setGroupInfo] = useState(null);
    const [unavailableDates, setUnavailableDates] = useState([]);
    const [members, setMembers] = useState([]);
    const [activeOrder, setActiveOrder] = useState(null);
    const [orders, setOrders] = useState([]);
    const [activeVote, setActiveVote] = useState(null);
    const [sharedWork, setSharedWork] = useState([]);
    const [announcements, setAnnouncements] = useState([]);
    const [payoutBatch, setPayoutBatch] = useState(null);
    const [spokenMinutes, setSpokenMinutes] = useState([]);

    // Sakhi-specific synced slices
    const [personalData, setPersonalData] = useState(null);
    const [currentStatus, setCurrentStatus] = useState(null);
    const [history, setHistory] = useState([]);
    const [payouts, setPayouts] = useState([]);
    const [totalEarnings, setTotalEarnings] = useState(0);
    const [peers, setPeers] = useState([]);

    const [authTick, setAuthTick] = useState(0);

    useEffect(() => {
        const handleAuthChange = () => {
            setAuthTick((t) => t + 1);
        };
        window.addEventListener('sakhisetu-auth-changed', handleAuthChange);
        window.addEventListener('storage', handleAuthChange);
        return () => {
            window.removeEventListener('sakhisetu-auth-changed', handleAuthChange);
            window.removeEventListener('storage', handleAuthChange);
        };
    }, []);

    const refreshDashboard = useCallback(async () => {
        const token = getStoredToken();
        const user = getStoredUser();
        if (!token || !user) {
            setGroupInfo(null);
            setUnavailableDates([]);
            setMembers([]);
            setOrders([]);
            setActiveOrder(null);
            setActiveVote(null);
            setSharedWork([]);
            setPayoutBatch(null);
            setSpokenMinutes([]);
            setAnnouncements([]);
            setPersonalData(null);
            setCurrentStatus(null);
            setHistory([]);
            setPayouts([]);
            setTotalEarnings(0);
            setPeers([]);
            return;
        }

        try {
            if (user.role === 'leader') {
                const data = await apiRequest('/leader/dashboard');
                setGroupInfo(data.groupInfo || null);
                setUnavailableDates(data.unavailableDates || []);
                setMembers(data.members || []);
                setOrders(data.orders || []);
                setActiveOrder(data.activeOrder || null);
                setActiveVote(data.activeVote || null);
                setSharedWork(data.sharedWork || []);
                setPayoutBatch(data.payoutBatch || null);
                setSpokenMinutes(data.spokenMinutes || []);
                setAnnouncements(data.announcements || []);
            } else if (user.role === 'sakhi') {
                const data = await apiRequest('/sakhi/dashboard');
                setPersonalData(data.personalData || null);
                setGroupInfo(data.groupInfo || null);
                setActiveOrder(data.activeOrder || null);
                setCurrentStatus(data.currentStatus || null);
                setActiveVote(data.activeVote || null);
                setSharedWork(data.sharedWork || []);
                setHistory(data.history || []);
                setPayouts(data.payouts || []);
                setTotalEarnings(Number(data.totalEarnings || 0));
                setPeers(data.peers || []);
                setAnnouncements(data.announcements || []);
            }
        } catch (err) {
            console.error('[Dashboard Sync Error]', err.message);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        refreshDashboard();

        const token = getStoredToken();
        const user = getStoredUser();
        if (!token || !user?.gid) return undefined;

        const streamUrl = `${getApiBaseUrl()}/sync/stream/${encodeURIComponent(
            user.gid
        )}?token=${encodeURIComponent(token)}`;
        const eventSource = new EventSource(streamUrl);

        const syncEvents = [
            'PROGRESS_UPDATED',
            'VOTE_STARTED',
            'VOTE_CAST',
            'WORK_SHARED',
            'ORDER_UPDATED',
            'NEW_BUYER_ORDER',
            'ORDER_ACCEPTED_PAYMENT_UNLOCKED',
            'PAYMENT_SUBMITTED',
            'PAYOUT_SENT',
            'PAYOUT_RELEASED',
            'ORDER_SETTLED',
            'BROADCAST_SENT',
        ];

        const handler = () => {
            refreshDashboard();
        };

        syncEvents.forEach((evt) => eventSource.addEventListener(evt, handler));

        return () => {
            syncEvents.forEach((evt) => eventSource.removeEventListener(evt, handler));
            eventSource.close();
        };
    }, [refreshDashboard, authTick]);

    const updateGroupSettings = useCallback(
        async (payload) => {
            const res = await apiRequest('/leader/group-settings', {
                method: 'PATCH',
                body: payload,
            });
            await refreshDashboard();
            return res.group;
        },
        [refreshDashboard]
    );

    const uploadGroupMedia = useCallback(
        async (formData) => {
            const res = await apiRequest('/leader/group-settings/upload', {
                method: 'POST',
                body: formData,
            });
            await refreshDashboard();
            return res;
        },
        [refreshDashboard]
    );

    const blockUnavailableDate = useCallback(
        async (date) => {
            await apiRequest('/leader/unavailable-dates', {
                method: 'POST',
                body: { date },
            });
            await refreshDashboard();
        },
        [refreshDashboard]
    );

    const unblockUnavailableDate = useCallback(
        async (date) => {
            await apiRequest(`/leader/unavailable-dates/${encodeURIComponent(date)}`, {
                method: 'DELETE',
            });
            await refreshDashboard();
        },
        [refreshDashboard]
    );

    const startVote = useCallback(
        async ({ orderRef = '', language = 'Hindi', question = '', voteType = 'order_accept' }) => {
            const cleanQuestion = String(question || '').trim();
            if (!cleanQuestion) return null;
            const res = await apiRequest('/leader/votes', {
                method: 'POST',
                body: {
                    orderId: orderRef || activeOrder?.orderId || null,
                    voteType,
                    question: cleanQuestion,
                    language,
                },
            });
            setActiveVote(res.vote);
            await refreshDashboard();
            return res.vote;
        },
        [activeOrder?.orderId, refreshDashboard]
    );

    const castSakhiVote = useCallback(
        async ({ vote }) => {
            if (!activeVote?.id || (vote !== 'YES' && vote !== 'NO')) return null;
            const res = await apiRequest(`/sakhi/votes/${encodeURIComponent(activeVote.id)}`, {
                method: 'POST',
                body: { choice: vote, channel: 'App' },
            });
            setActiveVote(res.vote);
            return res.vote;
        },
        [activeVote]
    );

    const updateMemberProgress = useCallback(
        async ({ completedUnits, percentCompleted, remainingDuration, lastUpdateChannel = 'App' }) => {
            const res = await apiRequest('/sakhi/progress', {
                method: 'PATCH',
                body: { completedUnits, percentCompleted, remainingDuration, lastUpdateChannel },
            });
            await refreshDashboard();
            return res.currentStatus;
        },
        [refreshDashboard]
    );

    const recordPeerShare = useCallback(
        async ({ toId, sharedTaskId, amountOfWorkShared, moneyValueOfShare, idempotencyKey }) => {
            const res = await apiRequest('/sakhi/share-work', {
                method: 'POST',
                body: { toId, sharedTaskId, amountOfWorkShared, moneyValueOfShare, idempotencyKey },
            });
            await refreshDashboard();
            return res.share;
        },
        [refreshDashboard]
    );

    const createOrder = useCallback(
        async ({ title, taskType, quantity, materialCost, labourCost, marginPercent }) => {
            const res = await apiRequest('/leader/orders', {
                method: 'POST',
                body: { title, taskType, quantity, materialCost, labourCost, marginPercent },
            });
            await refreshDashboard();
            return res.order;
        },
        [refreshDashboard]
    );

    const acceptBuyerOrder = useCallback(
        async (orderId) => {
            const res = await apiRequest(`/leader/orders/${encodeURIComponent(orderId)}/accept`, {
                method: 'POST',
            });
            await refreshDashboard();
            return res.order;
        },
        [refreshDashboard]
    );

    const confirmOrderPayment = useCallback(
        async (orderId, stage) => {
            const res = await apiRequest(
                `/leader/orders/${encodeURIComponent(orderId)}/confirm-payment`,
                {
                    method: 'POST',
                    body: { stage },
                }
            );
            await refreshDashboard();
            return res;
        },
        [refreshDashboard]
    );

    const updateBuyerOrderStatus = useCallback(
        async ({ stage, deliveryStatus, orderId }) => {
            const targetId = orderId || activeOrder?.orderId;
            if (!targetId) return null;
            const res = await apiRequest(`/leader/orders/${encodeURIComponent(targetId)}/status`, {
                method: 'PATCH',
                body: { status: stage, deliveryStatus },
            });
            await refreshDashboard();
            return res.order;
        },
        [activeOrder?.orderId, refreshDashboard]
    );

    const allocateOrder = useCallback(
        async (orderId) => {
            const targetId = orderId || activeOrder?.orderId;
            if (!targetId) return null;
            const res = await apiRequest(`/leader/orders/${encodeURIComponent(targetId)}/allocate`, {
                method: 'POST',
            });
            await refreshDashboard();
            return res;
        },
        [activeOrder?.orderId, refreshDashboard]
    );

    const saveQcChecklist = useCallback(
        async ({ orderId, qcChecklist, qcPassed }) => {
            const targetId = orderId || activeOrder?.orderId;
            if (!targetId) return null;
            const res = await apiRequest(`/leader/orders/${encodeURIComponent(targetId)}/qc`, {
                method: 'PATCH',
                body: { qcChecklist, qcPassed },
            });
            await refreshDashboard();
            return res.order;
        },
        [activeOrder?.orderId, refreshDashboard]
    );

    const triggerRawMaterials = useCallback(
        async (orderId) => {
            const targetId = orderId || activeOrder?.orderId;
            if (!targetId) return null;
            const res = await apiRequest(
                `/leader/orders/${encodeURIComponent(targetId)}/trigger-materials`,
                { method: 'POST' }
            );
            await refreshDashboard();
            return res.order;
        },
        [activeOrder?.orderId, refreshDashboard]
    );

    const broadcastMessage = useCallback(
        async ({ title, message, channel = 'SMS + Voice', targetIds = [] }) => {
            const res = await apiRequest('/leader/comms/broadcast', {
                method: 'POST',
                body: { title, message, channel, targetIds },
            });
            await refreshDashboard();
            return res.broadcast;
        },
        [refreshDashboard]
    );

    const addSpokenMinute = useCallback(
        async ({ transcript, discardRawAudio = true, language = 'Hindi' }) => {
            const res = await apiRequest('/leader/comms/minutes', {
                method: 'POST',
                body: { transcript, discardRawAudio, language },
            });
            await refreshDashboard();
            return res.minute;
        },
        [refreshDashboard]
    );

    const requestPayoutVote = useCallback(
        async ({ splitPolicy = 'Piece-Rate', totalPool = 0, orderId = null }) => {
            const policy = splitPolicy === 'Equal Split' ? 'equal' : 'piece_rate';
            const targetOrderId = orderId || activeOrder?.orderId || null;
            const vote = await startVote({
                orderRef: targetOrderId,
                voteType: 'payout_release',
                question: `Approve ${splitPolicy} UPI Escrow Payout (₹${Number(totalPool || 0).toLocaleString(
                    'en-IN'
                )})`,
                language: 'Hindi',
            });
            const calc = await apiRequest('/leader/payouts/calculate', {
                method: 'POST',
                body: {
                    orderId: targetOrderId,
                    splitPolicy: policy,
                    totalPool: Number(totalPool) || 0,
                    voteId: vote?.id || null,
                },
            });
            await refreshDashboard();
            return calc;
        },
        [activeOrder?.orderId, refreshDashboard, startVote]
    );

    const distributePayoutBatch = useCallback(
        async (batchId) => {
            const targetBatch = batchId || payoutBatch?.id;
            if (!targetBatch) return null;
            const res = await apiRequest(`/leader/payouts/${encodeURIComponent(targetBatch)}/distribute`, {
                method: 'POST',
            });
            await refreshDashboard();
            return res;
        },
        [payoutBatch?.id, refreshDashboard]
    );

    const releaseUpiEscrowPayout = useCallback(
        async (batchId) => {
            const targetBatch = batchId || payoutBatch?.id;
            if (!targetBatch) return false;
            await apiRequest(`/leader/payouts/${encodeURIComponent(targetBatch)}/release`, {
                method: 'POST',
            });
            await refreshDashboard();
            return true;
        },
        [payoutBatch?.id, refreshDashboard]
    );

    const confirmPayoutReceived = useCallback(
        async (payoutId) => {
            const res = await apiRequest(
                `/sakhi/payouts/${encodeURIComponent(payoutId)}/confirm-received`,
                { method: 'POST' }
            );
            await refreshDashboard();
            return res;
        },
        [refreshDashboard]
    );

    const value = useMemo(
        () => ({
            groupInfo,
            unavailableDates,
            members,
            orders,
            activeOrder,
            activeVote,
            sharedWork,
            announcements,
            payoutBatch,
            spokenMinutes,
            personalData,
            currentStatus,
            history,
            payouts,
            totalEarnings,
            peers,
            refreshDashboard,
            updateGroupSettings,
            uploadGroupMedia,
            blockUnavailableDate,
            unblockUnavailableDate,
            startVote,
            castSakhiVote,
            updateMemberProgress,
            recordPeerShare,
            createOrder,
            acceptBuyerOrder,
            confirmOrderPayment,
            updateBuyerOrderStatus,
            allocateOrder,
            saveQcChecklist,
            triggerRawMaterials,
            broadcastMessage,
            addSpokenMinute,
            requestPayoutVote,
            distributePayoutBatch,
            releaseUpiEscrowPayout,
            confirmPayoutReceived,
        }),
        [
            groupInfo,
            unavailableDates,
            members,
            orders,
            activeOrder,
            activeVote,
            sharedWork,
            announcements,
            payoutBatch,
            spokenMinutes,
            personalData,
            currentStatus,
            history,
            payouts,
            totalEarnings,
            peers,
            refreshDashboard,
            updateGroupSettings,
            uploadGroupMedia,
            blockUnavailableDate,
            unblockUnavailableDate,
            startVote,
            castSakhiVote,
            updateMemberProgress,
            recordPeerShare,
            createOrder,
            acceptBuyerOrder,
            confirmOrderPayment,
            updateBuyerOrderStatus,
            allocateOrder,
            saveQcChecklist,
            triggerRawMaterials,
            broadcastMessage,
            addSpokenMinute,
            requestPayoutVote,
            distributePayoutBatch,
            releaseUpiEscrowPayout,
            confirmPayoutReceived,
        ]
    );

    return <GroupSyncContext.Provider value={value}>{children}</GroupSyncContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGroupSync() {
    const context = useContext(GroupSyncContext);
    if (!context) {
        throw new Error('useGroupSync must be used within a GroupSyncProvider');
    }
    return context;
}

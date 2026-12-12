import { useMemo, useState } from 'react';
import {
    PhoneCall,
    Vote,
    CheckCircle2,
    XCircle,
    Clock,
    Inbox,
    Wallet,
    Lock,
    Unlock,
    ShieldCheck,
    MessageSquareText,
    Send,
    Mic,
    MicOff,
    Radio,
} from 'lucide-react';
import { useGroupSync } from '../shared/context/GroupSyncContext';

const LANGUAGES = [
    'Hindi',
    'Marathi',
    'Tamil',
    'Telugu',
    'Bengali',
    'Gujarati',
    'Kannada',
    'Odia',
    'English',
];

const BROADCAST_TEMPLATES = {
    'Task Reminder': 'Reminder: Please update today’s completed unit count via App or Press 1 on the evening AI call.',
    'Material Arrival': 'Update: Consolidated raw material batch has arrived at the group hub for collection.',
    'Payout Approved': 'Good news: Group majority vote passed. UPI Escrow payout has been approved for settlement.',
};

/* 1. IVR VOTING TAB */
export function LeaderVoting() {
    const { members, activeVote, startVote } = useGroupSync();

    const [orderRef, setOrderRef] = useState('');
    const [question, setQuestion] = useState('');
    const [language, setLanguage] = useState('Hindi');
    const [launchMsg, setLaunchMsg] = useState('');

    const handleLaunch = (e) => {
        e.preventDefault();
        if (!question.trim()) return;
        startVote({
            orderRef,
            question,
            language,
            voteType: 'order',
        });
        setLaunchMsg(`Automated Exotel IVR campaign launched in ${language}. Synced live to Sakhi Home.`);
    };

    const yesCount = activeVote?.yesCount || 0;
    const noCount = activeVote?.noCount || 0;
    const pendingCount = activeVote?.pendingCount || 0;
    const totalBase = Math.max(1, yesCount + noCount + pendingCount);
    const yesPct = Math.round((yesCount / totalBase) * 100);
    const noPct = Math.round((noCount / totalBase) * 100);

    return (
        <div className="space-y-6">
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#C84B11]">
                    Exotel Cloud IVR + App Governance
                </span>
                <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">IVR Voting</h1>
            </div>

            {launchMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-[#0F8B78]/30 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#072B27]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F8B78]" />
                    {launchMsg}
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
                {/* Campaign Initiation Form */}
                <form
                    onSubmit={handleLaunch}
                    className="rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm space-y-4"
                >
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#072B27] text-[#F5A623]">
                            <PhoneCall className="h-4 w-4" />
                        </div>
                        <div>
                            <h2 className="font-serif text-lg font-bold">
                                Launch IVR Voting Campaign
                            </h2>
                            <p className="text-xs text-[#072B27]/65">
                                Reaches keypad phones &amp; smartphones simultaneously
                            </p>
                        </div>
                    </div>

                    <label className="block text-xs font-semibold text-[#072B27]">
                        Order / Payout Reference
                        <input
                            type="text"
                            value={orderRef}
                            onChange={(e) => setOrderRef(e.target.value)}
                            placeholder="e.g. ORD-2026-041 or PAY-BATCH-1"
                            className="mt-1 w-full rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-3.5 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                        />
                    </label>

                    <label className="block text-xs font-semibold text-[#072B27]">
                        Voting Question
                        <textarea
                            rows={3}
                            required
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder="Ask members to approve order terms, raw material quote, or payout release..."
                            className="mt-1 w-full rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-3.5 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                        />
                    </label>

                    <label className="block text-xs font-semibold text-[#072B27]">
                        IVR Voice Language
                        <select
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-3.5 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                        >
                            {LANGUAGES.map((lang) => (
                                <option key={lang} value={lang}>
                                    {lang}
                                </option>
                            ))}
                        </select>
                    </label>

                    <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E59500] px-4 py-3 text-xs font-bold text-[#072B27] transition hover:bg-[#f5a623]"
                    >
                        <Radio className="h-4 w-4" />
                        Launch Automated IVR Calls (Press 1 Accept / Press 2 Reject)
                    </button>
                </form>

                {/* Live Majority Progress Bar */}
                <section className="flex flex-col justify-between rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E59500]/15 text-[#C84B11]">
                                    <Vote className="h-4 w-4" />
                                </div>
                                <h2 className="font-serif text-lg font-bold">Live Majority Tally</h2>
                            </div>
                            {activeVote && (
                                <span
                                    className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                                        activeVote.majorityReached
                                            ? 'bg-emerald-100 text-[#0F8B78]'
                                            : 'bg-amber-100 text-[#C84B11]'
                                    }`}
                                >
                                    {activeVote.majorityReached ? 'Majority Passed' : 'Vote Live'}
                                </span>
                            )}
                        </div>

                        {activeVote ? (
                            <div className="mt-5 space-y-4">
                                <div className="rounded-xl bg-[#FAF8F3] p-4">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#072B27]/60">
                                        {activeVote.orderRef || 'Active Resolution'} • {activeVote.language}
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-[#072B27]">
                                        {activeVote.title}
                                    </p>
                                </div>

                                {/* Progress Bar */}
                                <div>
                                    <div className="flex h-4 overflow-hidden rounded-full bg-[#072B27]/10">
                                        <div
                                            className="bg-[#0F8B78] transition-all"
                                            style={{ width: `${yesPct}%` }}
                                        />
                                        <div
                                            className="bg-[#C84B11] transition-all"
                                            style={{ width: `${noPct}%` }}
                                        />
                                    </div>

                                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                                        <div className="rounded-xl bg-emerald-50 p-2.5">
                                            <span className="inline-flex items-center gap-1 font-bold text-[#0F8B78]">
                                                <CheckCircle2 className="h-3.5 w-3.5" /> YES
                                            </span>
                                            <p className="mt-1 font-serif text-lg font-bold">{yesCount}</p>
                                        </div>
                                        <div className="rounded-xl bg-rose-50 p-2.5">
                                            <span className="inline-flex items-center gap-1 font-bold text-[#C84B11]">
                                                <XCircle className="h-3.5 w-3.5" /> NO
                                            </span>
                                            <p className="mt-1 font-serif text-lg font-bold">{noCount}</p>
                                        </div>
                                        <div className="rounded-xl bg-[#FAF8F3] p-2.5">
                                            <span className="inline-flex items-center gap-1 font-bold text-[#072B27]/70">
                                                <Clock className="h-3.5 w-3.5" /> Pending
                                            </span>
                                            <p className="mt-1 font-serif text-lg font-bold">{pendingCount}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="mt-5 flex items-center gap-3 rounded-xl border border-dashed border-[#072B27]/20 bg-[#FAF8F3] p-5 text-xs text-[#072B27]/65">
                                <Inbox className="h-4 w-4 shrink-0 text-[#0F8B78]" />
                                No active IVR vote running. Launch a campaign to see real-time Sakhi responses.
                            </div>
                        )}
                    </div>
                </section>
            </div>

            {/* Per-Member Call Delivery Table */}
            <section className="overflow-hidden rounded-2xl border border-[#072B27]/12 bg-white shadow-sm">
                <div className="border-b border-[#072B27]/10 px-5 py-4">
                    <h2 className="font-serif text-lg font-bold">Per-Member Call Delivery &amp; Fallback</h2>
                    <p className="text-xs text-[#072B27]/65">
                        Tracks Answered, Auto-Retry 1/2, and Missed → Alert Digital Sakhi Buddy states
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#072B27] text-emerald-100">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Sakhi (ID)</th>
                                <th className="px-4 py-3 font-semibold">Phone</th>
                                <th className="px-4 py-3 font-semibold">Call Delivery Status</th>
                                <th className="px-4 py-3 font-semibold">Recorded Vote</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#072B27]/10">
                            {members.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-4 py-10 text-center text-[#072B27]/60">
                                        <PhoneCall className="mx-auto mb-2 h-8 w-8 text-[#072B27]/30" />
                                        No group members synced yet. Exotel call delivery logs per Sakhi will appear here.
                                    </td>
                                </tr>
                            ) : (
                                members.map((m) => {
                                    const memberVote = activeVote?.votesByMember?.[m.id];
                                    const deliveryStatus = memberVote
                                        ? 'Answered'
                                        : m.ivrStatus || 'Auto-Retry 1/2';
                                    return (
                                        <tr key={m.id} className="hover:bg-[#FAF8F3]">
                                            <td className="px-4 py-3 font-semibold">
                                                {m.name} ({m.id})
                                            </td>
                                            <td className="px-4 py-3 font-mono">{m.phoneNumber || '—'}</td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                                        deliveryStatus === 'Answered'
                                                            ? 'bg-emerald-50 text-[#0F8B78]'
                                                            : deliveryStatus.startsWith('Missed')
                                                            ? 'bg-rose-50 text-[#C84B11]'
                                                            : 'bg-amber-50 text-[#C84B11]'
                                                    }`}
                                                >
                                                    {deliveryStatus}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-bold">
                                                {memberVote || 'Pending'}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

/* 2. PAYOUTS TAB */
export function LeaderPayouts() {
    const {
        members,
        sharedWork,
        activeVote,
        payoutBatch,
        requestPayoutVote,
        releaseUpiEscrowPayout,
    } = useGroupSync();

    const [splitPolicy, setSplitPolicy] = useState(payoutBatch?.splitPolicy || 'Piece-Rate');
    const [poolAmount, setPoolAmount] = useState(
        payoutBatch?.totalPool ? String(payoutBatch.totalPool) : ''
    );
    const [payoutNotice, setPayoutNotice] = useState('');

    const paySlips = useMemo(() => {
        if (members.length === 0) return [];
        const numericPool = Number(poolAmount) || 0;
        const totalPct = members.reduce((sum, m) => sum + (Number(m.percentCompleted) || 0), 0);

        return members.map((m) => {
            let grossCompleted = Number(m.grossCompleted) || 0;
            if (grossCompleted === 0 && numericPool > 0) {
                grossCompleted =
                    splitPolicy === 'Equal Split'
                        ? numericPool / members.length
                        : totalPct > 0
                        ? ((Number(m.percentCompleted) || 0) / totalPct) * numericPool
                        : 0;
            }

            const sharedOut = sharedWork
                .filter((s) => s.fromId === m.id)
                .reduce((sum, s) => sum + (Number(s.moneyValueOfShare) || 0), 0);

            const sharedIn = sharedWork
                .filter((s) => s.toId === m.id)
                .reduce((sum, s) => sum + (Number(s.moneyValueOfShare) || 0), 0);

            const netPayable = grossCompleted - sharedOut + sharedIn;

            return {
                id: m.id,
                name: m.name,
                grossCompleted,
                sharedOut,
                sharedIn,
                netPayable,
            };
        });
    }, [members, sharedWork, splitPolicy, poolAmount]);

    const computedPool =
        Number(poolAmount) ||
        paySlips.reduce((sum, row) => sum + Math.max(0, row.netPayable), 0);

    const isMajorityApproved = Boolean(activeVote?.majorityReached);

    const handleRequestVote = () => {
        requestPayoutVote({ splitPolicy, totalPool: computedPool });
        setPayoutNotice('Group Payout Vote sent to App + Exotel IVR.');
    };

    const handleReleaseEscrow = () => {
        const released = releaseUpiEscrowPayout();
        if (released) {
            setPayoutNotice('UPI Escrow Payout released cleanly with majority approval.');
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-[#0F8B78]">
                        ACID Escrow Settlement
                    </span>
                    <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">Payouts</h1>
                </div>

                {/* Split Policy Toggle */}
                <div className="inline-flex rounded-xl border border-[#072B27]/15 bg-white p-1 shadow-sm">
                    {['Piece-Rate', 'Equal Split'].map((policy) => (
                        <button
                            key={policy}
                            type="button"
                            onClick={() => setSplitPolicy(policy)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                                splitPolicy === policy
                                    ? 'bg-[#072B27] text-white'
                                    : 'text-[#072B27]/70 hover:text-[#072B27]'
                            }`}
                        >
                            {policy}
                        </button>
                    ))}
                </div>
            </div>

            {payoutNotice && (
                <div className="flex items-center gap-2 rounded-xl border border-[#0F8B78]/30 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#072B27]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F8B78]" />
                    {payoutNotice}
                </div>
            )}

            {/* Pool & Governance Gate Card */}
            <div className="grid gap-4 rounded-2xl border border-[#072B27]/12 bg-white p-5 shadow-sm sm:grid-cols-3 sm:items-end">
                <label className="block text-xs font-semibold text-[#072B27]">
                    Escrow Payout Pool (₹)
                    <input
                        type="number"
                        min="0"
                        value={poolAmount}
                        onChange={(e) => setPoolAmount(e.target.value)}
                        placeholder="0"
                        className="mt-1 w-full rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-3.5 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                    />
                </label>

                <button
                    type="button"
                    onClick={handleRequestVote}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E59500] px-4 py-2.5 text-xs font-bold text-[#072B27] transition hover:bg-[#f5a623]"
                >
                    <Vote className="h-4 w-4" />
                    Request Group Payout Vote (App + IVR)
                </button>

                <button
                    type="button"
                    disabled={!isMajorityApproved || payoutBatch?.status === 'RELEASED'}
                    onClick={handleReleaseEscrow}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        payoutBatch?.status === 'RELEASED'
                            ? 'bg-emerald-100 text-[#0F8B78]'
                            : isMajorityApproved
                            ? 'bg-[#0F8B78] text-white hover:bg-[#0d7767]'
                            : 'cursor-not-allowed border border-[#072B27]/15 bg-[#FAF8F3] text-[#072B27]/45'
                    }`}
                >
                    {isMajorityApproved ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    {payoutBatch?.status === 'RELEASED'
                        ? 'UPI Escrow Released'
                        : 'Release UPI Escrow Payout'}
                </button>
            </div>

            {/* Member Pay Slip Table */}
            <section className="overflow-hidden rounded-2xl border border-[#072B27]/12 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#072B27]/10 px-5 py-4">
                    <div>
                        <h2 className="font-serif text-lg font-bold">Member Pay Slip Table</h2>
                        <p className="text-xs text-[#072B27]/65">
                            Formula: Gross Completed − Shared Out + Shared In = Net Payable ({splitPolicy})
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F8B78]">
                        <ShieldCheck className="h-4 w-4" />
                        {isMajorityApproved ? 'Majority Approved' : 'Locked Pending Group Vote'}
                    </span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#072B27] text-emerald-100">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Sakhi (ID)</th>
                                <th className="px-4 py-3 font-semibold">Gross Completed</th>
                                <th className="px-4 py-3 font-semibold">Shared Out (−)</th>
                                <th className="px-4 py-3 font-semibold">Shared In (+)</th>
                                <th className="px-4 py-3 font-semibold">Net Payable</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#072B27]/10">
                            {paySlips.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-10 text-center text-[#072B27]/60">
                                        <Wallet className="mx-auto mb-2 h-8 w-8 text-[#072B27]/30" />
                                        No Sakhi pay slips available yet. Synced group members and peer shares will calculate automatically here.
                                    </td>
                                </tr>
                            ) : (
                                paySlips.map((row) => (
                                    <tr key={row.id} className="hover:bg-[#FAF8F3]">
                                        <td className="px-4 py-3 font-semibold">
                                            {row.name} ({row.id})
                                        </td>
                                        <td className="px-4 py-3">
                                            ₹{row.grossCompleted.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-4 py-3 text-[#C84B11]">
                                            −₹{row.sharedOut.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-4 py-3 text-[#0F8B78]">
                                            +₹{row.sharedIn.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-4 py-3 font-bold text-[#072B27]">
                                            ₹{row.netPayable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

/* 3. AI COMMS TAB */
export function LeaderComms() {
    const {
        members,
        announcements,
        spokenMinutes,
        broadcastMessage,
        addSpokenMinute,
    } = useGroupSync();

    // Broadcast state
    const [templateKey, setTemplateKey] = useState('Task Reminder');
    const [messageText, setMessageText] = useState(BROADCAST_TEMPLATES['Task Reminder']);
    const [selectedMemberIds, setSelectedMemberIds] = useState([]);
    const [broadcastNotice, setBroadcastNotice] = useState('');

    // Spoken Meeting Minutes state
    const [discardRawAudio, setDiscardRawAudio] = useState(true);
    const [recording, setRecording] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [minutesNotice, setMinutesNotice] = useState('');

    const handleTemplateSelect = (key) => {
        setTemplateKey(key);
        setMessageText(BROADCAST_TEMPLATES[key]);
    };

    const toggleTargetMember = (id) => {
        setSelectedMemberIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleDispatchBroadcast = (e) => {
        e.preventDefault();
        if (!messageText.trim()) return;
        broadcastMessage({
            title: templateKey,
            message: messageText,
            channel: 'Lyzr AI SMS + Voice',
            targetIds: selectedMemberIds,
        });
        setBroadcastNotice(
            `Broadcast queued for ${
                selectedMemberIds.length > 0 ? `${selectedMemberIds.length} selected Sakhis` : 'all group Sakhis'
            }.`
        );
    };

    const handleBroadcastMinutes = () => {
        if (!transcript.trim()) return;
        addSpokenMinute({
            transcript,
            discardRawAudio,
            language: 'Hindi',
        });
        broadcastMessage({
            title: 'Spoken Meeting Minutes',
            message: `${transcript.trim()} — Press [1] Confirm / [2] Query`,
            channel: 'SMS + Voice Call',
        });
        setMinutesNotice('Minutes logged & dispatched via SMS & Voice Call ([1] Confirm / [2] Query).');
        setTranscript('');
        setRecording(false);
    };

    return (
        <div className="space-y-6">
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#C84B11]">
                    Lyzr AI + Consented Governance
                </span>
                <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">AI Comms</h1>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                {/* 1. Lyzr AI Automated SMS / Voice Broadcast Panel */}
                <form
                    onSubmit={handleDispatchBroadcast}
                    className="rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm space-y-4"
                >
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#072B27] text-[#F5A623]">
                            <MessageSquareText className="h-4 w-4" />
                        </div>
                        <div>
                            <h2 className="font-serif text-lg font-bold">
                                Lyzr AI SMS / Voice Broadcast
                            </h2>
                            <p className="text-xs text-[#072B27]/65">
                                Automated DLT SMS &amp; native-voice call dispatch
                            </p>
                        </div>
                    </div>

                    {broadcastNotice && (
                        <div className="rounded-xl border border-[#0F8B78]/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-[#072B27]">
                            {broadcastNotice}
                        </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                        {Object.keys(BROADCAST_TEMPLATES).map((key) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => handleTemplateSelect(key)}
                                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                    templateKey === key
                                        ? 'border-[#072B27] bg-[#072B27] text-white'
                                        : 'border-[#072B27]/15 bg-[#FAF8F3] text-[#072B27]'
                                }`}
                            >
                                {key}
                            </button>
                        ))}
                    </div>

                    <textarea
                        rows={3}
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder="Compose message for group Sakhis..."
                        className="w-full rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-3.5 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                    />

                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#072B27]/60">
                            Target Recipients ({selectedMemberIds.length === 0 ? 'All Sakhis' : `${selectedMemberIds.length} Selected`})
                        </p>
                        {members.length === 0 ? (
                            <p className="mt-1 text-xs text-[#072B27]/55">
                                Defaults to All Sakhis once group roster is synced.
                            </p>
                        ) : (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {members.map((m) => {
                                    const active = selectedMemberIds.includes(m.id);
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => toggleTargetMember(m.id)}
                                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                                active
                                                    ? 'border-[#0F8B78] bg-[#0F8B78] text-white'
                                                    : 'border-[#072B27]/15 bg-[#FAF8F3] text-[#072B27]'
                                            }`}
                                        >
                                            {m.name}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E59500] px-4 py-3 text-xs font-bold text-[#072B27] transition hover:bg-[#f5a623]"
                    >
                        <Send className="h-4 w-4" />
                        Dispatch SMS &amp; Voice Broadcast
                    </button>
                </form>

                {/* 2. Consented Spoken Meeting Minutes */}
                <section className="rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E59500]/15 text-[#C84B11]">
                                <Mic className="h-4 w-4" />
                            </div>
                            <div>
                                <h2 className="font-serif text-lg font-bold">
                                    Consented Spoken Meeting Minutes
                                </h2>
                                <p className="text-xs text-[#072B27]/65">
                                    Bhashini speech-to-text summary for non-reader inclusion
                                </p>
                            </div>
                        </div>
                    </div>

                    {minutesNotice && (
                        <div className="rounded-xl border border-[#0F8B78]/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-[#072B27]">
                            {minutesNotice}
                        </div>
                    )}

                    {/* Zero-Surveillance Toggle */}
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#072B27]/12 bg-[#FAF8F3] px-4 py-3">
                        <span className="flex items-center gap-2 text-xs font-semibold text-[#072B27]">
                            <ShieldCheck className="h-4 w-4 text-[#0F8B78]" />
                            Raw audio discarded after transcription
                        </span>
                        <input
                            type="checkbox"
                            checked={discardRawAudio}
                            onChange={(e) => setDiscardRawAudio(e.target.checked)}
                            className="h-4 w-4 accent-[#0F8B78]"
                        />
                    </label>

                    {/* Mic Trigger UI */}
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setRecording((prev) => !prev)}
                            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                                recording
                                    ? 'animate-pulse bg-[#C84B11] text-white'
                                    : 'bg-[#072B27] text-white hover:bg-[#0D3F39]'
                            }`}
                        >
                            {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-[#F5A623]" />}
                            {recording ? 'Stop Recording' : 'Start Spoken Minutes'}
                        </button>
                        <span className="text-xs text-[#072B27]/60">
                            {recording ? 'Listening for consented meeting summary...' : 'Tap mic or type transcript below'}
                        </span>
                    </div>

                    {/* Transcript Preview Box */}
                    <label className="block text-xs font-semibold text-[#072B27]">
                        Transcript Preview
                        <textarea
                            rows={3}
                            value={transcript}
                            onChange={(e) => setTranscript(e.target.value)}
                            placeholder="Transcribed meeting decisions will appear here for leader review before broadcast..."
                            className="mt-1 w-full rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-3.5 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                        />
                    </label>

                    <button
                        type="button"
                        onClick={handleBroadcastMinutes}
                        disabled={!transcript.trim()}
                        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold transition ${
                            transcript.trim()
                                ? 'bg-[#0F8B78] text-white hover:bg-[#0d7767]'
                                : 'cursor-not-allowed border border-[#072B27]/15 bg-[#FAF8F3] text-[#072B27]/45'
                        }`}
                    >
                        Broadcast Minutes via SMS &amp; Voice Call ([1] Confirm / [2] Query)
                    </button>
                </section>
            </div>

            {/* Dispatch & Minutes Log */}
            <section className="rounded-2xl border border-[#072B27]/12 bg-white p-5 shadow-sm">
                <h2 className="font-serif text-lg font-bold">Recent Broadcasts &amp; Minutes</h2>
                {announcements.length === 0 && spokenMinutes.length === 0 ? (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-[#072B27]/20 bg-[#FAF8F3] p-5 text-xs text-[#072B27]/65">
                        <Inbox className="h-4 w-4 shrink-0 text-[#0F8B78]" />
                        No broadcasts or spoken minutes dispatched in this session yet.
                    </div>
                ) : (
                    <div className="mt-3 space-y-2.5">
                        {announcements.map((item) => (
                            <div
                                key={item.id}
                                className="rounded-xl border border-[#072B27]/10 bg-[#FAF8F3] px-4 py-3 text-xs"
                            >
                                <div className="flex items-center justify-between font-bold text-[#072B27]">
                                    <span>{item.title}</span>
                                    <span className="text-[11px] font-semibold text-[#0F8B78]">
                                        {item.channel}
                                    </span>
                                </div>
                                <p className="mt-1 text-[#072B27]/80">{item.message}</p>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

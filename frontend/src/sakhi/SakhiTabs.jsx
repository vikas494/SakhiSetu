import { useState } from 'react';
import { useGroupSync } from '../shared/context/GroupSyncContext';
import {
    Vote,
    ClipboardList,
    Clock,
    CheckCircle2,
    XCircle,
    Share2,
    History,
    Star,
    Bot,
    Mic,
    Send,
    Inbox,
} from 'lucide-react';

/* 1. HOME TAB — Present Task Going On + Active Group Leader Voting */
export function SakhiHome() {
    // Synced live from GroupSyncContext (Current Status + Active Leader Vote); no dummy data
    const { personalData, currentStatus, activeVote, castSakhiVote } = useGroupSync();
    const myVote = personalData?.id ? activeVote?.votesByMember?.[personalData.id] : null;

    return (
        <div className="space-y-6">
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#C84B11]">
                    Sakhi Workspace
                </span>
                <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">Home</h1>
            </div>

            {/* Section A: Active Group Leader Voting */}
            <section className="rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E59500]/15 text-[#C84B11]">
                            <Vote className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 className="font-serif text-lg font-bold">Group Leader Voting</h2>
                            <p className="text-xs text-[#072B27]/65">
                                Majority approval for new orders or payout releases
                            </p>
                        </div>
                    </div>
                    {activeVote && (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-[#C84B11]">
                            Vote Live
                        </span>
                    )}
                </div>

                {activeVote ? (
                    <div className="mt-4 space-y-4 rounded-xl bg-[#FAF8F3] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold">{activeVote.title}</p>
                            <span className="text-[11px] font-bold text-[#0F8B78]">
                                {activeVote.yesCount || 0} YES • {activeVote.noCount || 0} NO
                            </span>
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => castSakhiVote({ vote: 'YES' })}
                                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                                    myVote === 'YES'
                                        ? 'bg-[#072B27] text-[#F5A623] ring-2 ring-[#E59500]'
                                        : 'bg-[#0F8B78] text-white hover:bg-[#0d7767]'
                                }`}
                            >
                                <CheckCircle2 className="h-4 w-4" /> Vote YES (Press 1)
                            </button>
                            <button
                                type="button"
                                onClick={() => castSakhiVote({ vote: 'NO' })}
                                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                                    myVote === 'NO'
                                        ? 'border-[#C84B11] bg-[#C84B11] text-white'
                                        : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                }`}
                            >
                                <XCircle className="h-4 w-4" /> Vote NO (Press 2)
                            </button>
                        </div>
                        {myVote && (
                            <p className="text-[11px] font-semibold text-[#0F8B78]">
                                Your vote ({myVote}) has been synced live with your Group Leader.
                            </p>
                        )}
                    </div>
                ) : (
                    <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-[#072B27]/20 bg-[#FAF8F3] p-4 text-xs text-[#072B27]/65">
                        <Inbox className="h-4 w-4 shrink-0 text-[#0F8B78]" />
                        No active voting started by your group leader right now.
                    </div>
                )}
            </section>

            {/* Section B: Present Task Going On (Current Status Table) */}
            <section className="rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#072B27] text-[#F5A623]">
                        <ClipboardList className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="font-serif text-lg font-bold">Present Ongoing Task</h2>
                        <p className="text-xs text-[#072B27]/65">Live status synced from your group ledger</p>
                    </div>
                </div>

                {currentStatus ? (
                    <div className="mt-5 space-y-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="rounded-xl bg-[#FAF8F3] p-3.5">
                                <span className="text-[11px] font-semibold uppercase text-[#072B27]/60">
                                    Current Task ID
                                </span>
                                <p className="mt-1 font-serif text-lg font-bold">{currentStatus.currentTaskId}</p>
                            </div>
                            <div className="rounded-xl bg-[#FAF8F3] p-3.5">
                                <span className="text-[11px] font-semibold uppercase text-[#072B27]/60">
                                    Remaining Duration
                                </span>
                                <p className="mt-1 font-serif text-lg font-bold">{currentStatus.remainingDuration}</p>
                            </div>
                            <div className="rounded-xl bg-[#FAF8F3] p-3.5">
                                <span className="text-[11px] font-semibold uppercase text-[#072B27]/60">
                                    Work Sharing
                                </span>
                                <p className="mt-1 font-serif text-lg font-bold">
                                    {currentStatus.sharing ? 'Active' : 'Off'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between text-xs font-semibold">
                                <span>Percent Task Completed</span>
                                <span className="text-[#0F8B78]">{currentStatus.percentCompleted}%</span>
                            </div>
                            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#072B27]/10">
                                <div
                                    className="h-full rounded-full bg-[#0F8B78]"
                                    style={{ width: `${currentStatus.percentCompleted}%` }}
                                />
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-[#072B27]/20 bg-[#FAF8F3] p-5 text-xs text-[#072B27]/65">
                        <Clock className="h-4 w-4 shrink-0 text-[#0F8B78]" />
                        No ongoing task assigned yet. Active tasks from the database will appear here.
                    </div>
                )}
            </section>
        </div>
    );
}

/* 2. CURRENT ORDER TAB — Full Order Details & Live Status */
export function SakhiCurrentOrder() {
    const { currentStatus: currentOrder, peers, updateMemberProgress, recordPeerShare } =
        useGroupSync();
    const [progressPct, setProgressPct] = useState('');
    const [remainingText, setRemainingText] = useState('');
    const [shareToId, setShareToId] = useState('');
    const [shareUnits, setShareUnits] = useState('');
    const [shareValue, setShareValue] = useState('');
    const [actionMsg, setActionMsg] = useState('');

    const handleProgressSubmit = async (e) => {
        e.preventDefault();
        setActionMsg('');
        try {
            await updateMemberProgress({
                percentCompleted: Number(progressPct) || 0,
                remainingDuration: remainingText || currentOrder?.remainingDuration,
                lastUpdateChannel: 'App',
            });
            setActionMsg('Progress synced live with your SHG Leader.');
        } catch (err) {
            setActionMsg(err.message || 'Failed to update progress.');
        }
    };

    const handleShareSubmit = async (e) => {
        e.preventDefault();
        if (!shareToId || !currentOrder?.currentTaskId) return;
        setActionMsg('');
        try {
            await recordPeerShare({
                toId: shareToId,
                sharedTaskId: currentOrder.currentTaskId,
                amountOfWorkShared: Number(shareUnits) || 0,
                moneyValueOfShare: Number(shareValue) || 0,
            });
            setShareUnits('');
            setShareValue('');
            setActionMsg('Peer work-share committed atomically to ACID ledger.');
        } catch (err) {
            setActionMsg(err.message || 'Failed to share work.');
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#0F8B78]">
                    Active Assignment
                </span>
                <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">Current Order</h1>
            </div>

            {currentOrder ? (
                <div className="rounded-2xl border border-[#072B27]/12 bg-white p-6 shadow-sm space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#072B27]/10 pb-4">
                        <div>
                            <span className="text-xs font-semibold text-[#072B27]/60">Task ID</span>
                            <h2 className="font-serif text-2xl font-bold">{currentOrder.currentTaskId}</h2>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                            {currentOrder.percentCompleted}% Completed
                        </span>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl bg-[#FAF8F3] p-4">
                            <span className="text-xs text-[#072B27]/60">Assigned Worker</span>
                            <p className="mt-1 text-sm font-bold">
                                {currentOrder.name} ({currentOrder.id})
                            </p>
                        </div>
                        <div className="rounded-xl bg-[#FAF8F3] p-4">
                            <span className="text-xs text-[#072B27]/60">Remaining Duration</span>
                            <p className="mt-1 text-sm font-bold">{currentOrder.remainingDuration}</p>
                        </div>
                        <div className="rounded-xl bg-[#FAF8F3] p-4">
                            <span className="text-xs text-[#072B27]/60">Sharing Enabled</span>
                            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold">
                                <Share2 className="h-4 w-4 text-[#0F8B78]" />
                                {currentOrder.sharing ? 'Yes' : 'No'}
                            </p>
                        </div>
                    </div>

                    {actionMsg && (
                        <div className="rounded-xl border border-[#0F8B78]/30 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-[#072B27]">
                            {actionMsg}
                        </div>
                    )}

                    <div className="grid gap-4 border-t border-[#072B27]/10 pt-4 sm:grid-cols-2">
                        <form onSubmit={handleProgressSubmit} className="space-y-2.5 rounded-xl bg-[#FAF8F3] p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#072B27]">
                                Update Progress
                            </p>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                value={progressPct}
                                onChange={(e) => setProgressPct(e.target.value)}
                                placeholder="Percent completed (0-100)"
                                className="w-full rounded-lg border border-[#072B27]/20 bg-white px-3 py-2 text-xs"
                            />
                            <input
                                type="text"
                                value={remainingText}
                                onChange={(e) => setRemainingText(e.target.value)}
                                placeholder="Remaining duration (e.g. 2 days)"
                                className="w-full rounded-lg border border-[#072B27]/20 bg-white px-3 py-2 text-xs"
                            />
                            <button
                                type="submit"
                                className="w-full rounded-lg bg-[#072B27] py-2 text-xs font-bold text-white"
                            >
                                Save Progress
                            </button>
                        </form>

                        <form onSubmit={handleShareSubmit} className="space-y-2.5 rounded-xl bg-[#FAF8F3] p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#C84B11]">
                                Peer Work-Share
                            </p>
                            <select
                                value={shareToId}
                                onChange={(e) => setShareToId(e.target.value)}
                                className="w-full rounded-lg border border-[#072B27]/20 bg-white px-3 py-2 text-xs"
                            >
                                <option value="">Select peer Sakhi...</option>
                                {peers.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.id})
                                    </option>
                                ))}
                            </select>
                            <div className="grid grid-cols-2 gap-2">
                                <input
                                    type="number"
                                    min="1"
                                    value={shareUnits}
                                    onChange={(e) => setShareUnits(e.target.value)}
                                    placeholder="Units"
                                    className="w-full rounded-lg border border-[#072B27]/20 bg-white px-3 py-2 text-xs"
                                />
                                <input
                                    type="number"
                                    min="0"
                                    value={shareValue}
                                    onChange={(e) => setShareValue(e.target.value)}
                                    placeholder="Value (₹)"
                                    className="w-full rounded-lg border border-[#072B27]/20 bg-white px-3 py-2 text-xs"
                                />
                            </div>
                            <button
                                type="submit"
                                className="w-full rounded-lg bg-[#E59500] py-2 text-xs font-bold text-[#072B27]"
                            >
                                Share Work Atomically
                            </button>
                        </form>
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl border border-dashed border-[#072B27]/20 bg-white p-10 text-center">
                    <ClipboardList className="mx-auto h-10 w-10 text-[#072B27]/30" />
                    <h2 className="mt-3 font-serif text-lg font-bold">No Current Order</h2>
                    <p className="mt-1 text-xs text-[#072B27]/65">
                        Once an order is assigned to your account in the database, full order details,
                        completion progress, and sharing status will render here.
                    </p>
                </div>
            )}
        </div>
    );
}

/* 3. ORDER HISTORY TAB — Exact Columns from History Table */
export function SakhiOrderHistory() {
    const { history } = useGroupSync();

    return (
        <div className="space-y-6">
            <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#0F8B78]">
                    Completed Records
                </span>
                <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">Order History</h1>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#072B27]/12 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#072B27] text-emerald-100">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Task ID</th>
                                <th className="px-4 py-3 font-semibold">Task Type</th>
                                <th className="px-4 py-3 font-semibold">Happiness Score</th>
                                <th className="px-4 py-3 font-semibold">Time Taken</th>
                                <th className="px-4 py-3 font-semibold">Money Earned</th>
                                <th className="px-4 py-3 font-semibold">Payment Status</th>
                                <th className="px-4 py-3 font-semibold">Vote</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#072B27]/10">
                            {history.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-[#072B27]/60">
                                        <History className="mx-auto mb-2 h-8 w-8 text-[#072B27]/30" />
                                        No order history records yet.
                                    </td>
                                </tr>
                            ) : (
                                history.map((row) => (
                                    <tr key={row.taskId} className="hover:bg-[#FAF8F3]">
                                        <td className="px-4 py-3 font-mono font-semibold">{row.taskId}</td>
                                        <td className="px-4 py-3">{row.taskType}</td>
                                        <td className="px-4 py-3 inline-flex items-center gap-1">
                                            <Star className="h-3.5 w-3.5 text-[#E59500]" /> {row.happinessScore}
                                        </td>
                                        <td className="px-4 py-3">{row.timeTaken}</td>
                                        <td className="px-4 py-3 font-bold text-[#0F8B78]">₹{row.moneyEarned}</td>
                                        <td className="px-4 py-3">{row.paymentStatus}</td>
                                        <td className="px-4 py-3">{row.vote}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

/* 4. AI ASSISTANT TAB — JARVIS-Like Voice & Text Assistant */
export function SakhiAIAssistant() {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [listening, setListening] = useState(false);

    const handleSend = (e) => {
        e.preventDefault();
        const trimmed = input.trim();
        if (!trimmed) return;
        // Appends only the user's real prompt; Lyzr AI + Bhashini response will connect in Backend phase
        setMessages((prev) => [
            ...prev,
            { id: Date.now(), sender: 'sakhi', text: trimmed },
        ]);
        setInput('');
    };

    return (
        <div className="flex h-[calc(100vh-11.5rem)] flex-col overflow-hidden rounded-2xl border border-[#072B27]/12 bg-white shadow-sm">
            {/* Assistant Header */}
            <div className="flex items-center justify-between bg-[#072B27] px-5 py-4 text-white">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E59500] text-[#072B27]">
                        <Bot className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="font-serif text-lg font-bold">SakhiSetu AI Assistant</h1>
                        <p className="text-[11px] text-emerald-200/80">
                            Ask about tasks, earnings, votes, or update progress by voice or text
                        </p>
                    </div>
                </div>
            </div>

            {/* Message Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF8F3]/60 p-4">
                {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center text-[#072B27]/60">
                        <Bot className="h-10 w-10 text-[#0F8B78]/50" />
                        <p className="mt-2 text-sm font-semibold text-[#072B27]">
                            Ready to assist you
                        </p>
                        <p className="mt-1 max-w-sm text-xs">
                            Type a question or tap the microphone to query your orders, earnings, or update task
                            status once Lyzr AI is connected.
                        </p>
                    </div>
                ) : (
                    messages.map((m) => (
                        <div
                            key={m.id}
                            className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${m.sender === 'sakhi'
                                    ? 'ml-auto bg-[#072B27] text-white'
                                    : 'mr-auto border border-[#072B27]/10 bg-white text-[#072B27]'
                                }`}
                        >
                            {m.text}
                        </div>
                    ))
                )}
            </div>

            {/* Input & Voice Controls */}
            <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-[#072B27]/10 bg-white p-3"
            >
                <button
                    type="button"
                    onClick={() => setListening(!listening)}
                    aria-label="Toggle voice input"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${listening
                            ? 'animate-pulse bg-[#C84B11] text-white'
                            : 'bg-[#072B27]/10 text-[#072B27] hover:bg-[#072B27]/20'
                        }`}
                >
                    <Mic className="h-5 w-5" />
                </button>

                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={listening ? 'Listening... (Bhashini Voice ready)' : 'Ask or update your task...'}
                    className="flex-1 rounded-xl border border-[#072B27]/20 bg-[#FAF8F3] px-4 py-2.5 text-sm outline-none focus:border-[#0F8B78] focus:bg-white"
                />

                <button
                    type="submit"
                    aria-label="Send message"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E59500] text-[#072B27] transition hover:bg-[#f5a623]"
                >
                    <Send className="h-4 w-4" />
                </button>
            </form>
        </div>
    );
}
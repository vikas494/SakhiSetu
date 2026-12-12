import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    Users,
    Crown,
    ShoppingBag,
    Truck,
    X,
    Eye,
    EyeOff,
    ArrowRight,
    Lock,
    UserCheck,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { apiRequest, setStoredAuth } from '../api/client';

const INTERFACES = [
    {
        id: 'sakhi',
        title: 'Sakhi',
        tag: 'SHG Member / Artisan',
        desc: 'Access your tasks, audio pay slips, peer work-sharing, and JARVIS voice assistant.',
        icon: Users,
        accent: 'text-[#0F8B78] bg-[#0F8B78]/10',
    },
    {
        id: 'leader',
        title: 'Leader',
        tag: 'SHG Head / Secretary',
        desc: 'Create and manage your group, run majority votes, split orders, and broadcast spoken minutes.',
        icon: Crown,
        accent: 'text-[#C84B11] bg-[#E59500]/15',
    },
    {
        id: 'buyer',
        title: 'Buyer',
        tag: 'Bulk & Institutional Buyer',
        desc: 'Post bulk specifications, approve samples, track live production, and settle via escrow.',
        icon: ShoppingBag,
        accent: 'text-[#072B27] bg-[#072B27]/10',
    },
    {
        id: 'seller',
        title: 'Seller',
        tag: 'Raw Material Supplier',
        desc: 'Supply yarn, spices, and packaging directly to SHG clusters on approved bulk orders.',
        icon: Truck,
        accent: 'text-[#0F8B78] bg-emerald-100',
    },
];

export default function AuthPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [selectedRole, setSelectedRole] = useState(() => {
        const paramRole = searchParams.get('role');
        if (!paramRole) return null;
        const normalized = paramRole === 'supplier' ? 'seller' : paramRole;
        return INTERFACES.find((item) => item.id === normalized) || null;
    });
    const [userId, setUserId] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [statusMessage, setStatusMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const openModal = (roleObj) => {
        setSelectedRole(roleObj);
        setUserId('');
        setPassword('');
        setShowPassword(false);
        setStatusMessage('');
    };

    const closeModal = () => {
        setSelectedRole(null);
        setStatusMessage('');
        if (searchParams.get('role')) {
            setSearchParams({});
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!userId.trim() || !password.trim() || !selectedRole) return;
        setErrorMessage('');
        setStatusMessage('');
        setSubmitting(true);

        try {
            const data = await apiRequest('/auth/login', {
                method: 'POST',
                body: {
                    role: selectedRole.id,
                    id: userId.trim(),
                    password,
                },
            });
            setStoredAuth(data.token, data.user);
            const routeMap = {
                sakhi: '/sakhi',
                leader: '/leader',
                buyer: '/buyer',
                seller: '/seller',
            };
            navigate(routeMap[data.user.role] || '/auth');
        } catch (err) {
            setErrorMessage(err.message || 'Sign in failed.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#072B27] antialiased">
            <Navbar />

            {/* Header Band */}
            <section className="relative overflow-hidden bg-[#072B27] py-14 text-white">
                <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                        background:
                            'radial-gradient(circle at 80% 20%, rgba(229,149,0,0.2), transparent 45%), radial-gradient(circle at 15% 85%, rgba(15,139,120,0.25), transparent 45%)',
                    }}
                />
                <div className="relative mx-auto max-w-6xl px-6 text-center">
                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/60 px-3.5 py-1 text-xs font-semibold text-[#F5A623]">
                        SakhiSetu Portal Access
                    </span>
                    <h1 className="mt-4 font-serif text-3xl font-bold sm:text-5xl">
                        Choose Your Interface
                    </h1>
                    <p className="mx-auto mt-3 max-w-xl text-sm text-emerald-100/80 sm:text-base">
                        Select your role below to sign in to your account or register a new profile on SakhiSetu.
                    </p>
                </div>
            </section>

            {/* 4 Role Options Grid */}
            <main className="mx-auto max-w-6xl px-6 py-14">
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {INTERFACES.map((role) => {
                        const Icon = role.icon;
                        return (
                            <button
                                key={role.id}
                                type="button"
                                onClick={() => openModal(role)}
                                className="group flex flex-col justify-between rounded-2xl border border-[#072B27]/12 bg-white p-6 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#E59500] hover:shadow-xl"
                            >
                                <div>
                                    <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${role.accent}`}>
                                        <Icon className="h-6 w-6" />
                                    </div>
                                    <span className="mt-4 block text-[11px] font-bold uppercase tracking-wider text-[#0F8B78]">
                                        {role.tag}
                                    </span>
                                    <h2 className="mt-1 font-serif text-2xl font-bold text-[#072B27]">
                                        {role.title}
                                    </h2>
                                    <p className="mt-2 text-xs leading-relaxed text-[#072B27]/70">
                                        {role.desc}
                                    </p>
                                </div>

                                <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-[#C84B11] transition-transform group-hover:translate-x-1">
                                    Continue as {role.title} <ArrowRight className="h-3.5 w-3.5" />
                                </div>
                            </button>
                        );
                    })}
                </div>
            </main>

            {/* Sign In Pop-Up Modal */}
            {selectedRole && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#072B27]/70 p-4 backdrop-blur-sm"
                    onClick={closeModal}
                >
                    <div
                        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#072B27]/15 bg-[#FAF8F3] shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Top Strip */}
                        <div className="flex items-center justify-between bg-[#072B27] px-6 py-5 text-white">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E59500] text-[#072B27]">
                                    <selectedRole.icon className="h-5 w-5" />
                                </div>
                                <div>
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-[#F5A623]">
                                        {selectedRole.tag}
                                    </span>
                                    <h3 className="font-serif text-xl font-bold">
                                        {selectedRole.title} Sign In
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                aria-label="Close modal"
                                className="rounded-lg p-1.5 text-emerald-100/75 transition hover:bg-white/10 hover:text-white"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Modal Form */}
                        <form onSubmit={handleLogin} className="p-6">
                            <div className="space-y-4">
                                <div>
                                    <label
                                        htmlFor="login-id"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#072B27]/80"
                                    >
                                        ID
                                    </label>
                                    <div className="relative">
                                        <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#072B27]/45" />
                                        <input
                                            id="login-id"
                                            type="text"
                                            required
                                            value={userId}
                                            onChange={(e) => setUserId(e.target.value)}
                                            placeholder={`Enter your ${selectedRole.title} ID`}
                                            className="w-full rounded-xl border border-[#072B27]/20 bg-white py-3 pl-10 pr-4 text-sm text-[#072B27] outline-none transition focus:border-[#0F8B78] focus:ring-2 focus:ring-[#0F8B78]/20"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label
                                        htmlFor="login-password"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#072B27]/80"
                                    >
                                        Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#072B27]/45" />
                                        <input
                                            id="login-password"
                                            type={showPassword ? 'text' : 'password'}
                                            required
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Enter your password"
                                            className="w-full rounded-xl border border-[#072B27]/20 bg-white py-3 pl-10 pr-11 text-sm text-[#072B27] outline-none transition focus:border-[#0F8B78] focus:ring-2 focus:ring-[#0F8B78]/20"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#072B27]/50 hover:text-[#072B27]"
                                        >
                                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {errorMessage && (
                                <div className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                                    {errorMessage}
                                </div>
                            )}

                            {statusMessage && (
                                <div className="mt-4 rounded-xl border border-[#0F8B78]/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                                    {statusMessage}
                                </div>
                            )}

                            {/* Login Button */}
                            <button
                                type="submit"
                                disabled={submitting}
                                className="mt-6 w-full rounded-xl bg-[#072B27] py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#0D3F39] disabled:opacity-60"
                            >
                                {submitting ? 'Signing in...' : 'Login'}
                            </button>

                            {/* Directly below Login Button: Sign Up / Register Redirect */}
                            <div className="mt-4 text-center text-xs text-[#072B27]/75">
                                Don&rsquo;t have an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => navigate(`/register/${selectedRole.id}`)}
                                    className="font-bold text-[#C84B11] underline-offset-2 hover:underline"
                                >
                                    Sign up / Register
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
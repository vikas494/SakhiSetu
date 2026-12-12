import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Search,
    Users,
    Star,
    MapPin,
    Sparkles,
    Inbox,
    ArrowRight,
} from 'lucide-react';
import { apiRequest, getApiBaseUrl } from '../shared/api/client';

export default function BuyerHome() {
    const navigate = useNavigate();
    const [groups, setGroups] = useState([]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('service');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const apiOrigin = getApiBaseUrl().replace(/\/api$/, '');

    useEffect(() => {
        let active = true;
        const timer = setTimeout(async () => {
            setLoading(true);
            setError('');
            try {
                const params = new URLSearchParams();
                if (search.trim()) params.set('search', search.trim());
                if (category) params.set('category', category);
                const data = await apiRequest(`/buyer/groups?${params.toString()}`);
                if (active) setGroups(data.groups || []);
            } catch (err) {
                if (active) setError(err.message || 'Failed to load SHG groups.');
            } finally {
                if (active) setLoading(false);
            }
        }, 200);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [search, category]);

    return (
        <div className="space-y-6">
            {/* Discovery Header */}
            <div className="rounded-2xl bg-[#072B27] p-6 text-white shadow-md">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#F5A623]">
                    Verified Rural SHG Marketplace
                </span>
                <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">
                    Book Self-Help Groups Directly
                </h1>
                <p className="mt-1 max-w-xl text-xs text-emerald-100/80">
                    Transparent daily wages, zero middlemen, and group-voted commitments.
                </p>

                {/* Search + Category Filter */}
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-200/60" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search by skill, SHG group name, or pincode..."
                            className="w-full rounded-xl border border-white/15 bg-[#0D3F39] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-emerald-100/50 outline-none focus:border-[#E59500]"
                        />
                    </div>

                    <div className="inline-flex rounded-xl border border-white/15 bg-[#0D3F39] p-1">
                        <button
                            type="button"
                            onClick={() => setCategory('service')}
                            className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                                category === 'service'
                                    ? 'bg-[#E59500] text-[#072B27]'
                                    : 'text-emerald-100 hover:text-white'
                            }`}
                        >
                            Services
                        </button>
                        <button
                            type="button"
                            disabled
                            className="cursor-not-allowed rounded-lg px-3.5 py-2 text-xs font-semibold text-emerald-100/45"
                        >
                            Products (Coming Soon)
                        </button>
                    </div>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                    {error}
                </div>
            )}

            {/* SHG Cards Grid */}
            {loading ? (
                <div className="rounded-2xl border border-[#072B27]/10 bg-white p-10 text-center text-xs text-[#072B27]/60">
                    Loading registered Self-Help Groups...
                </div>
            ) : groups.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#072B27]/20 bg-white p-12 text-center">
                    <Inbox className="mx-auto h-10 w-10 text-[#072B27]/30" />
                    <h2 className="mt-3 font-serif text-lg font-bold">No SHG Groups Available</h2>
                    <p className="mt-1 text-xs text-[#072B27]/65">
                        Registered Self-Help Groups matching your search will appear here once created by an SHG Leader.
                    </p>
                </div>
            ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {groups.map((grp) => (
                        <button
                            key={grp.gid}
                            type="button"
                            onClick={() => navigate(`/buyer/group/${grp.gid}`)}
                            className="group flex flex-col overflow-hidden rounded-2xl border border-[#072B27]/12 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#E59500] hover:shadow-xl"
                        >
                            {/* Cover Image / Clean Fallback Emblem */}
                            <div className="relative h-40 w-full overflow-hidden bg-[#072B27]">
                                {grp.cover_image_url ? (
                                    <img
                                        src={`${apiOrigin}${grp.cover_image_url}`}
                                        alt={grp.group_name}
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                ) : (
                                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#072B27] to-[#0D3F39] text-[#F5A623]">
                                        <Sparkles className="h-9 w-9" />
                                        <span className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-100/80">
                                            SakhiSetu Verified SHG
                                        </span>
                                    </div>
                                )}

                                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#072B27]/90 px-2.5 py-1 text-[11px] font-bold text-[#F5A623] backdrop-blur-sm">
                                    <Star className="h-3 w-3 fill-[#F5A623]" />
                                    {Number(grp.happiness_score || 0).toFixed(1)}
                                </span>
                            </div>

                            <div className="flex flex-1 flex-col justify-between p-5">
                                <div>
                                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0F8B78]">
                                        <span className="inline-flex items-center gap-1">
                                            <Users className="h-3.5 w-3.5" /> {grp.member_count} Sakhis
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-[#072B27]/60">
                                            <MapPin className="h-3.5 w-3.5" /> {grp.pincode}
                                        </span>
                                    </div>

                                    <h2 className="mt-2 font-serif text-lg font-bold text-[#072B27]">
                                        {grp.group_name}
                                    </h2>
                                    <p className="mt-1 line-clamp-2 text-xs text-[#072B27]/70">
                                        {grp.group_work}
                                    </p>
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-[#072B27]/10 pt-3">
                                    <div>
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#072B27]/55">
                                            Daily Wage / Sakhi
                                        </span>
                                        <p className="font-serif text-base font-bold text-[#0F8B78]">
                                            ₹{Number(grp.per_person_daily_wage || 0).toLocaleString('en-IN')}
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C84B11] group-hover:translate-x-0.5 transition">
                                        View &amp; Book <ArrowRight className="h-3.5 w-3.5" />
                                    </span>
                                </div>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

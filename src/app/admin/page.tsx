'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { BASE_PATH as BASE } from '@/lib/basepath';
import AdminSetupGate from '@/components/admin/AdminSetupGate';
import AdminEventsTab from '@/components/admin/AdminEventsTab';
import AdminCourtsTab from '@/components/admin/AdminCourtsTab';
import AdminPadlebotTab from '@/components/admin/AdminPadlebotTab';
import AdminSettingsTab from '@/components/admin/AdminSettingsTab';

type TabKey = 'overview' | 'events' | 'tournaments' | 'leagues' | 'courts' | 'padlebot' | 'settings';

interface BootstrapState {
    authenticated: boolean;
    hasOwner: boolean;
    isClubAdmin: boolean;
    user?: { id: string; name: string; email: string };
    club: { id: string; slug: string; name: string };
}

interface OverviewResponse {
    club: {
        id: string;
        slug: string;
        name: string;
        logoUrl: string | null;
        primaryColor: string;
        accentColor: string;
        plan: string;
        klubyOrgSlug: string | null;
        paymentsEnabled: boolean;
        bookingsEnabled: boolean;
        paymentProvider: string | null;
        stripeAccountId: string | null;
        payuPosId: string | null;
        whatsappEnabled: boolean;
        whatsappProvider: string;
        whatsappOwnerPhone: string | null;
        whatsappPhoneNumberId: string | null;
        whatsappAccessToken: string | null;
        whatsappWebhookUrl: string | null;
        notifyOnBooking: boolean;
        notifyOnEventReg: boolean;
        notifyOnPayment: boolean;
        notifyDailySummary: boolean;
        dailySummaryHour: number;
    };
    kpis: {
        upcomingEvents: number;
        todayBookings: number;
        todayBookingRevenue: number;
        activeTournaments: number;
        activeLeagues: number;
        unpaidRegistrations: number;
    };
    tournaments: Array<{
        id: string;
        name: string;
        status: string;
        isOfficial: boolean;
        entryFee: number;
        updatedAt: string;
    }>;
    bookings: Array<{
        id: string;
        playerName: string;
        startsAt: string;
        pricePln: number;
        status: string;
        paymentStatus: string;
        court: { name: string };
    }>;
    notifications: Array<{
        id: string;
        eventType: string;
        recipient: string;
        message: string;
        status: string;
        createdAt: string;
    }>;
}

const TABS: Array<{ key: TabKey; label: string }> = [
    { key: 'overview', label: 'Przegląd' },
    { key: 'events', label: 'Wydarzenia' },
    { key: 'tournaments', label: 'Turnieje' },
    { key: 'leagues', label: 'Ligi' },
    { key: 'courts', label: 'Korty i Rezerwacje' },
    { key: 'padlebot', label: 'Padlebot (WhatsApp)' },
    { key: 'settings', label: 'Ustawienia & Zespół' },
];

export default function AdminPage() {
    const [boot, setBoot] = useState<BootstrapState | null>(null);
    const [overview, setOverview] = useState<OverviewResponse | null>(null);
    const [tab, setTab] = useState<TabKey>('overview');
    const [leagueName, setLeagueName] = useState('');
    const [leagueTeams, setLeagueTeams] = useState('');
    const [leagues, setLeagues] = useState<Array<{ id: string; name: string; season: string; divisions: Array<{ id: string; name: string; teams: Array<{ id: string; name: string; points: number }> }> }>>([]);

    const loadAll = useCallback(async () => {
        const bRes = await fetch(`${BASE}/api/admin/bootstrap`, { cache: 'no-store' });
        const bData: BootstrapState = await bRes.json();
        setBoot(bData);

        if (bData.isClubAdmin) {
            const [ovRes, lgRes] = await Promise.all([
                fetch(`${BASE}/api/admin/overview`, { cache: 'no-store' }),
                fetch(`${BASE}/api/leagues`, { cache: 'no-store' }),
            ]);
            if (ovRes.ok) setOverview(await ovRes.json());
            if (lgRes.ok) {
                const lgData = await lgRes.json();
                setLeagues(lgData.leagues || []);
            }
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const handleToggleOfficial = async (id: string, current: boolean) => {
        await fetch(`${BASE}/api/admin/tournaments/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isOfficial: !current }),
        });
        await loadAll();
    };

    const handleDeleteTournament = async (id: string) => {
        await fetch(`${BASE}/api/admin/tournaments/${id}`, { method: 'DELETE' });
        await loadAll();
    };

    const handleCreateLeague = async (e: React.FormEvent) => {
        e.preventDefault();
        const teams = leagueTeams.split('\n').map((s) => s.trim()).filter(Boolean);
        await fetch(`${BASE}/api/leagues`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: leagueName, season: 'Sezon 2026', teams }),
        });
        setLeagueName('');
        setLeagueTeams('');
        await loadAll();
    };

    if (!boot) {
        return (
            <div className="min-h-screen bg-[#09090b] text-zinc-400 flex items-center justify-center text-xs uppercase tracking-widest">
                Ładowanie panelu...
            </div>
        );
    }

    if (!boot.isClubAdmin) {
        return (
            <AdminSetupGate
                authenticated={boot.authenticated}
                hasOwner={boot.hasOwner}
                userEmail={boot.user?.email}
                clubName={boot.club.name}
                onSuccess={loadAll}
            />
        );
    }

    return (
        <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
            {/* Minimalist Sidebar */}
            <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-zinc-800 bg-[#09090b] p-5 flex flex-col justify-between">
                <div>
                    <div className="flex items-center gap-3 pb-6 border-b border-zinc-800">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-xs font-black text-black">
                            PM
                        </div>
                        <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-white">{overview?.club.name || boot.club.name}</div>
                            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                                SaaS Admin • {overview?.club.plan || 'pro'}
                            </div>
                        </div>
                    </div>

                    <nav className="mt-5 flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
                        {TABS.map((item) => (
                            <button
                                key={item.key}
                                onClick={() => setTab(item.key)}
                                className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                                    tab === item.key
                                        ? 'bg-white text-black'
                                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="hidden md:block pt-6 border-t border-zinc-800 space-y-2 text-xs">
                    <Link href="/" className="block text-zinc-400 hover:text-white">
                        ← Widok gracza
                    </Link>
                    <div className="truncate text-[11px] text-zinc-600">{boot.user?.email}</div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 p-6 sm:p-10 max-w-6xl">
                {tab === 'overview' && overview && (
                    <div className="space-y-8">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h1 className="text-2xl font-bold tracking-tight text-white">Przegląd Klubu</h1>
                                <p className="text-xs text-zinc-400 mt-1">
                                    Kluczowe wskaźniki na żywo dla {overview.club.name}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <Link
                                    href="/tournament/new"
                                    className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200"
                                >
                                    + Nowy Turniej
                                </Link>
                                <button
                                    onClick={() => setTab('padlebot')}
                                    className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:border-zinc-500"
                                >
                                    Padlebot: {overview.club.whatsappEnabled ? 'ON' : 'OFF'}
                                </button>
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-500">Wydarzenia</div>
                                <div className="mt-2 text-3xl font-black text-white">{overview.kpis.upcomingEvents}</div>
                                <div className="mt-1 text-xs text-zinc-400">Nieopłacone zapisy: {overview.kpis.unpaidRegistrations}</div>
                            </div>
                            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-500">Dzisiejsze korty</div>
                                <div className="mt-2 text-3xl font-black text-white">{overview.kpis.todayBookings}</div>
                                <div className="mt-1 text-xs text-zinc-400">Wartość: {overview.kpis.todayBookingRevenue} zł</div>
                            </div>
                            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-500">Turnieje LIVE</div>
                                <div className="mt-2 text-3xl font-black text-white">{overview.kpis.activeTournaments}</div>
                                <div className="mt-1 text-xs text-zinc-400">Aktywne rozgrywki</div>
                            </div>
                            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                                <div className="text-[11px] uppercase tracking-wider text-zinc-500">Ligi sezonowe</div>
                                <div className="mt-2 text-3xl font-black text-white">{overview.kpis.activeLeagues}</div>
                                <div className="mt-1 text-xs text-zinc-400">Aktywne sezony</div>
                            </div>
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-sm font-bold text-white">Ostatnie rezerwacje</h2>
                                    <button onClick={() => setTab('courts')} className="text-xs text-zinc-400 hover:text-white">
                                        Wszystkie →
                                    </button>
                                </div>
                                <div className="space-y-2 text-xs">
                                    {overview.bookings.slice(0, 5).map((b) => (
                                        <div key={b.id} className="flex justify-between rounded-lg bg-black/50 px-3 py-2">
                                            <span className="text-white font-medium">{b.court.name} — {b.playerName}</span>
                                            <span className="text-zinc-400">{new Date(b.startsAt).toLocaleDateString('pl-PL')} • {b.pricePln} zł</span>
                                        </div>
                                    ))}
                                    {overview.bookings.length === 0 && <div className="text-zinc-500">Brak rezerwacji.</div>}
                                </div>
                            </div>

                            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-sm font-bold text-white">Logi Padlebota</h2>
                                    <button onClick={() => setTab('padlebot')} className="text-xs text-zinc-400 hover:text-white">
                                        Konfiguruj →
                                    </button>
                                </div>
                                <div className="space-y-2 text-xs">
                                    {overview.notifications.slice(0, 5).map((n) => (
                                        <div key={n.id} className="rounded-lg bg-black/50 px-3 py-2">
                                            <div className="flex justify-between text-zinc-400">
                                                <span>{n.eventType}</span>
                                                <span className="uppercase">{n.status}</span>
                                            </div>
                                            <div className="truncate text-zinc-200 mt-0.5">{n.message}</div>
                                        </div>
                                    ))}
                                    {overview.notifications.length === 0 && <div className="text-zinc-500">Brak powiadomień.</div>}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'events' && <AdminEventsTab klubyOrgSlug={overview?.club.klubyOrgSlug} />}

                {tab === 'tournaments' && overview && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-white">Turnieje Klubu</h2>
                                <p className="text-xs text-zinc-400">Zarządzaj turniejami, oznaczaj oficjalne i uruchamiaj Tryb TV.</p>
                            </div>
                            <Link href="/tournament/new" className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black">
                                + Nowy Turniej
                            </Link>
                        </div>

                        <div className="rounded-xl border border-zinc-800 bg-[#111113] divide-y divide-zinc-800">
                            {overview.tournaments.map((t) => (
                                <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div>
                                        <div className="font-bold text-sm text-white">{t.name}</div>
                                        <div className="text-zinc-400 mt-0.5">
                                            Status: {t.status} • {t.isOfficial ? 'Oficjalny' : 'Towarzyski'}
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            onClick={() => handleToggleOfficial(t.id, t.isOfficial)}
                                            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 hover:border-white"
                                        >
                                            {t.isOfficial ? 'Oznacz jako zwykły' : 'Oznacz jako oficjalny'}
                                        </button>
                                        <Link href={`/tournament/${t.id}/tv`} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-white">
                                            Tryb TV
                                        </Link>
                                        <Link href={`/tournament/${t.id}`} className="rounded-lg bg-white px-3 py-1.5 font-bold text-black">
                                            Otwórz
                                        </Link>
                                        <button
                                            onClick={() => handleDeleteTournament(t.id)}
                                            className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-zinc-500 hover:text-red-400"
                                        >
                                            Usuń
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {overview.tournaments.length === 0 && (
                                <div className="p-6 text-xs text-zinc-500">Brak turniejów.</div>
                            )}
                        </div>
                    </div>
                )}

                {tab === 'leagues' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-bold text-white">Ligi Klubowe</h2>
                                <p className="text-xs text-zinc-400">Szybkie tworzenie lig i podgląd tabel.</p>
                            </div>
                            <Link href="/leagues" className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-semibold text-white">
                                Pełny widok lig →
                            </Link>
                        </div>

                        <form onSubmit={handleCreateLeague} className="rounded-xl border border-zinc-800 bg-[#111113] p-5 space-y-3">
                            <input
                                required
                                placeholder="Nazwa ligi (np. Liga Wiosenna)"
                                value={leagueName}
                                onChange={(e) => setLeagueName(e.target.value)}
                                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                            />
                            <textarea
                                required
                                rows={3}
                                placeholder="Drużyny / pary (każda w osobnej linii)"
                                value={leagueTeams}
                                onChange={(e) => setLeagueTeams(e.target.value)}
                                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                            />
                            <button type="submit" className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black">
                                + Utwórz Ligę
                            </button>
                        </form>

                        <div className="space-y-3">
                            {leagues.map((l) => (
                                <div key={l.id} className="rounded-xl border border-zinc-800 bg-[#111113] p-4 flex items-center justify-between">
                                    <div>
                                        <div className="font-bold text-sm text-white">{l.name}</div>
                                        <div className="text-xs text-zinc-400">{l.season} • {l.divisions?.[0]?.teams?.length || 0} drużyn</div>
                                    </div>
                                    <Link href="/leagues" className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black">
                                        Zarządzaj wynikami
                                    </Link>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {tab === 'courts' && overview && (
                    <AdminCourtsTab bookings={overview.bookings} onRefreshOverview={loadAll} />
                )}

                {tab === 'padlebot' && overview && (
                    <AdminPadlebotTab
                        club={overview.club}
                        notifications={overview.notifications}
                        onRefresh={loadAll}
                    />
                )}

                {tab === 'settings' && overview && (
                    <AdminSettingsTab club={overview.club} onRefresh={loadAll} />
                )}
            </main>
        </div>
    );
}

'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface EventRegistrationItem {
    id: string;
    playerName: string;
    status: string;
    paymentStatus: string;
}

interface ClubEventItem {
    id: string;
    title: string;
    description: string | null;
    type: string;
    startsAt: string;
    maxParticipants: number;
    entryFee: number;
    status: string;
    tournamentId: string | null;
    externalSource: string | null;
    externalUrl: string | null;
    registrations: EventRegistrationItem[];
}

export default function EventsPage() {
    const router = useRouter();
    const [events, setEvents] = useState<ClubEventItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [syncing, setSyncing] = useState(false);
    const [klubySlug, setKlubySlug] = useState('baza-padel-club');
    const [syncMessage, setSyncMessage] = useState<string | null>(null);
    const [registeringId, setRegisteringId] = useState<string | null>(null);
    const [playerName, setPlayerName] = useState('');
    const [playerEmail, setPlayerEmail] = useState('');

    const loadEvents = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`${BASE}/api/events`);
            const data = await res.json();
            setEvents(data.events || []);
        } catch {
            setEvents([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    const handleSyncKlubyOrg = async () => {
        setSyncing(true);
        setSyncMessage(null);
        try {
            const res = await fetch(`${BASE}/api/integrations/kluby-org/sync`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ klubyOrgSlug: klubySlug }),
            });
            const data = await res.json();
            if (res.ok) {
                setSyncMessage(`Zsynchronizowano z kluby.org: pobrano ${data.fetched}, dodano ${data.created}, zaktualizowano ${data.updated}.`);
                await loadEvents();
            } else {
                setSyncMessage(`Błąd synchronizacji: ${data.error}`);
            }
        } catch {
            setSyncMessage('Nie udało się połączyć z kluby.org.');
        } finally {
            setSyncing(false);
        }
    };

    const handleRegister = async (eventId: string) => {
        if (!playerName.trim()) return;
        const res = await fetch(`${BASE}/api/events/${eventId}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerName, playerEmail }),
        });
        if (res.ok) {
            setRegisteringId(null);
            setPlayerName('');
            setPlayerEmail('');
            await loadEvents();
        }
    };

    const handleConvert = async (eventId: string) => {
        const res = await fetch(`${BASE}/api/events/${eventId}/convert`, { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.tournamentId) {
            router.push(`/tournament/${data.tournamentId}`);
        }
    };

    return (
        <>
            <Header />
            <main className="max-w-5xl mx-auto px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-extrabold text-white">Wydarzenia i Zapisy</h1>
                        <p className="text-sm text-navy-300 mt-1">
                            Kalendarz turniejów klubowych z automatycznym importem z kluby.org
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={klubySlug}
                            onChange={(e) => setKlubySlug(e.target.value)}
                            placeholder="Slug na kluby.org"
                            className="rounded-lg border border-navy-600 bg-navy-900 px-3 py-2 text-xs text-white"
                        />
                        <button
                            onClick={handleSyncKlubyOrg}
                            disabled={syncing}
                            className="btn-primary text-xs px-4 py-2"
                        >
                            {syncing ? 'Synchronizacja...' : '↻ Importuj z kluby.org'}
                        </button>
                    </div>
                </div>

                {syncMessage && (
                    <div className="mb-6 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-xs text-gold-300">
                        {syncMessage}
                    </div>
                )}

                {loading ? (
                    <div className="text-center py-12 text-navy-300">Ładowanie wydarzeń...</div>
                ) : events.length === 0 ? (
                    <div className="rounded-2xl border border-navy-700 bg-navy-800/60 p-10 text-center">
                        <p className="text-navy-200 font-semibold">Brak zaplanowanych wydarzeń.</p>
                        <p className="text-xs text-navy-400 mt-1">
                            Kliknij „Importuj z kluby.org”, aby pobrać nadchodzące turnieje z {klubySlug}.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {events.map((ev) => {
                            const confirmedCount = ev.registrations.filter((r) => r.status === 'confirmed').length;
                            const waitlistCount = ev.registrations.filter((r) => r.status === 'waitlist').length;
                            return (
                                <div key={ev.id} className="rounded-2xl border border-navy-700 bg-navy-800/80 p-5 flex flex-col justify-between">
                                    <div>
                                        <div className="flex items-center justify-between text-xs mb-2">
                                            <span className="rounded bg-gold-500/20 px-2 py-0.5 font-bold text-gold-400 uppercase">
                                                {ev.type}
                                            </span>
                                            {ev.externalSource === 'kluby_org' && (
                                                <span className="text-sky-400 font-semibold">kluby.org</span>
                                            )}
                                        </div>
                                        <h2 className="text-lg font-bold text-white">{ev.title}</h2>
                                        <div className="text-xs text-navy-300 mt-1">
                                            {new Date(ev.startsAt).toLocaleString('pl-PL')} • Wpisowe: {ev.entryFee} zł
                                        </div>
                                        <div className="text-xs text-navy-200 mt-3">
                                            Zapisani: <strong>{confirmedCount} / {ev.maxParticipants}</strong>
                                            {waitlistCount > 0 && ` (+${waitlistCount} rezerwowych)`}
                                        </div>
                                    </div>

                                    <div className="mt-4 pt-4 border-t border-navy-700 flex flex-wrap gap-2">
                                        {registeringId === ev.id ? (
                                            <div className="w-full space-y-2">
                                                <input
                                                    type="text"
                                                    placeholder="Imię i nazwisko"
                                                    value={playerName}
                                                    onChange={(e) => setPlayerName(e.target.value)}
                                                    className="w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-xs text-white"
                                                />
                                                <input
                                                    type="email"
                                                    placeholder="Email (opcjonalnie)"
                                                    value={playerEmail}
                                                    onChange={(e) => setPlayerEmail(e.target.value)}
                                                    className="w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-xs text-white"
                                                />
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => handleRegister(ev.id)}
                                                        className="btn-primary text-xs px-3 py-1.5"
                                                    >
                                                        Zapisz się
                                                    </button>
                                                    <button
                                                        onClick={() => setRegisteringId(null)}
                                                        className="text-xs text-navy-400 px-3 py-1.5"
                                                    >
                                                        Anuluj
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => setRegisteringId(ev.id)}
                                                    className="btn-primary text-xs px-3 py-1.5"
                                                >
                                                    Zapisz gracza
                                                </button>
                                                {ev.tournamentId ? (
                                                    <Link
                                                        href={`/tournament/${ev.tournamentId}`}
                                                        className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300"
                                                    >
                                                        Otwórz turniej →
                                                    </Link>
                                                ) : (
                                                    confirmedCount >= 4 && (
                                                        <button
                                                            onClick={() => handleConvert(ev.id)}
                                                            className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-bold text-gold-400"
                                                        >
                                                            Uruchom turniej
                                                        </button>
                                                    )
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>
        </>
    );
}

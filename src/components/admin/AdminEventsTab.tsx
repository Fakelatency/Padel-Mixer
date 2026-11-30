'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface RegItem {
    id: string;
    playerName: string;
    playerEmail: string | null;
    status: string;
    paymentStatus: string;
}

interface EventItem {
    id: string;
    title: string;
    type: string;
    startsAt: string;
    maxParticipants: number;
    entryFee: number;
    status: string;
    tournamentId: string | null;
    externalSource: string | null;
    registrations: RegItem[];
}

export default function AdminEventsTab({ klubyOrgSlug }: { klubyOrgSlug?: string | null }) {
    const router = useRouter();
    const [events, setEvents] = useState<EventItem[]>([]);
    const [title, setTitle] = useState('');
    const [type, setType] = useState('americano');
    const [startsAt, setStartsAt] = useState(() => new Date(Date.now() + 86400_000).toISOString().slice(0, 16));
    const [maxParticipants, setMaxParticipants] = useState(16);
    const [entryFee, setEntryFee] = useState(80);
    const [syncing, setSyncing] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const load = useCallback(async () => {
        const res = await fetch(`${BASE}/api/events`);
        const data = await res.json();
        setEvents(data.events || []);
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        const res = await fetch(`${BASE}/api/events`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, type, startsAt, maxParticipants, entryFee }),
        });
        if (res.ok) {
            setTitle('');
            setNotice('Dodano wydarzenie.');
            await load();
        }
    };

    const handleSync = async () => {
        setSyncing(true);
        setNotice(null);
        const res = await fetch(`${BASE}/api/integrations/kluby-org/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ klubyOrgSlug: klubyOrgSlug || 'baza-padel-club' }),
        });
        const data = await res.json();
        setNotice(`kluby.org: pobrano ${data.fetched ?? 0}, dodano ${data.created ?? 0}, zaktualizowano ${data.updated ?? 0}.`);
        setSyncing(false);
        await load();
    };

    const handleUpdateReg = async (eventId: string, registrationId: string, patch: Record<string, string>) => {
        await fetch(`${BASE}/api/admin/events/${eventId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ registrationId, ...patch }),
        });
        await load();
    };

    const handleDeleteEvent = async (id: string) => {
        await fetch(`${BASE}/api/admin/events/${id}`, { method: 'DELETE' });
        await load();
    };

    const handleConvert = async (id: string) => {
        const res = await fetch(`${BASE}/api/events/${id}/convert`, { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.tournamentId) {
            router.push(`/tournament/${data.tournamentId}`);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-white">Wydarzenia i Zapisy</h2>
                    <p className="text-xs text-zinc-400">Zarządzaj kalendarzem, listą rezerwową, wpłatami i importem z kluby.org.</p>
                </div>
                <button
                    onClick={handleSync}
                    disabled={syncing}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:border-white transition"
                >
                    {syncing ? 'Synchronizacja...' : '↻ Synchronizuj kluby.org'}
                </button>
            </div>

            {notice && (
                <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-200">
                    {notice}
                </div>
            )}

            <form onSubmit={handleCreate} className="rounded-xl border border-zinc-800 bg-[#111113] p-5 grid gap-3 sm:grid-cols-6 items-end">
                <div className="sm:col-span-2">
                    <label className="block text-[11px] text-zinc-400 mb-1">Nazwa wydarzenia</label>
                    <input
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="np. Piątkowe Americano"
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Typ</label>
                    <select
                        value={type}
                        onChange={(e) => setType(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    >
                        <option value="americano">Americano</option>
                        <option value="tournament">Turniej</option>
                        <option value="training">Trening</option>
                        <option value="open_day">Open Day</option>
                    </select>
                </div>
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Data i godzina</label>
                    <input
                        type="datetime-local"
                        value={startsAt}
                        onChange={(e) => setStartsAt(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Miejsca / Wpisowe</label>
                    <div className="flex gap-1.5">
                        <input
                            type="number"
                            value={maxParticipants}
                            onChange={(e) => setMaxParticipants(Number(e.target.value))}
                            className="w-1/2 rounded-lg border border-zinc-800 bg-black px-2 py-2 text-xs text-white"
                            title="Limit miejsc"
                        />
                        <input
                            type="number"
                            value={entryFee}
                            onChange={(e) => setEntryFee(Number(e.target.value))}
                            className="w-1/2 rounded-lg border border-zinc-800 bg-black px-2 py-2 text-xs text-white"
                            title="Wpisowe PLN"
                        />
                    </div>
                </div>
                <button type="submit" className="rounded-lg bg-white py-2 px-4 text-xs font-bold text-black hover:bg-zinc-200">
                    + Dodaj
                </button>
            </form>

            <div className="space-y-3">
                {events.map((ev) => {
                    const confirmed = ev.registrations.filter((r) => r.status === 'confirmed').length;
                    const expanded = expandedId === ev.id;
                    return (
                        <div key={ev.id} className="rounded-xl border border-zinc-800 bg-[#111113] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-sm text-white">{ev.title}</span>
                                        <span className="rounded border border-zinc-700 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">
                                            {ev.type}
                                        </span>
                                        {ev.externalSource && (
                                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                                                {ev.externalSource}
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-xs text-zinc-400 mt-1">
                                        {new Date(ev.startsAt).toLocaleString('pl-PL')} • {confirmed}/{ev.maxParticipants} graczy • {ev.entryFee} zł
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        onClick={() => setExpandedId(expanded ? null : ev.id)}
                                        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:border-white"
                                    >
                                        Zapisani ({ev.registrations.length})
                                    </button>
                                    {ev.tournamentId ? (
                                        <button
                                            onClick={() => router.push(`/tournament/${ev.tournamentId}`)}
                                            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black"
                                        >
                                            Otwórz turniej
                                        </button>
                                    ) : (
                                        confirmed >= 4 && (
                                            <button
                                                onClick={() => handleConvert(ev.id)}
                                                className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black"
                                            >
                                                Uruchom turniej
                                            </button>
                                        )
                                    )}
                                    <button
                                        onClick={() => handleDeleteEvent(ev.id)}
                                        className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-500 hover:text-red-400"
                                    >
                                        Usuń
                                    </button>
                                </div>
                            </div>

                            {expanded && (
                                <div className="mt-4 border-t border-zinc-800 pt-3 space-y-2">
                                    {ev.registrations.length === 0 ? (
                                        <div className="text-xs text-zinc-500">Brak zapisanych graczy.</div>
                                    ) : (
                                        ev.registrations.map((r) => (
                                            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/50 px-3 py-2 text-xs">
                                                <div>
                                                    <span className="font-semibold text-white">{r.playerName}</span>
                                                    <span className="ml-2 text-zinc-400">({r.status})</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-zinc-400">{r.paymentStatus}</span>
                                                    {r.paymentStatus === 'unpaid' && (
                                                        <button
                                                            onClick={() => handleUpdateReg(ev.id, r.id, { paymentStatus: 'paid_club' })}
                                                            className="rounded border border-zinc-700 px-2 py-1 text-[11px] text-white hover:bg-white hover:text-black"
                                                        >
                                                            Opłacono w klubie
                                                        </button>
                                                    )}
                                                    {r.status === 'waitlist' && (
                                                        <button
                                                            onClick={() => handleUpdateReg(ev.id, r.id, { registrationStatus: 'confirmed' })}
                                                            className="rounded border border-zinc-700 px-2 py-1 text-[11px] text-white"
                                                        >
                                                            Potwierdź
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

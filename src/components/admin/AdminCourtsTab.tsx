'use client';

import { useState, useEffect, useCallback } from 'react';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface CourtItem {
    id: string;
    name: string;
    surface: string;
    priceDay: number;
    pricePeak: number;
    priceWeekend: number;
    isActive: boolean;
}

interface BookingItem {
    id: string;
    playerName: string;
    startsAt: string;
    pricePln: number;
    status: string;
    paymentStatus: string;
    court: { name: string };
}

export default function AdminCourtsTab({
    bookings,
    onRefreshOverview,
}: {
    bookings: BookingItem[];
    onRefreshOverview: () => void;
}) {
    const [courts, setCourts] = useState<CourtItem[]>([]);
    const [name, setName] = useState('');
    const [priceDay, setPriceDay] = useState(70);
    const [pricePeak, setPricePeak] = useState(140);
    const [priceWeekend, setPriceWeekend] = useState(100);
    const [blockCourtId, setBlockCourtId] = useState('');
    const [blockStart, setBlockStart] = useState(() => new Date().toISOString().slice(0, 16));
    const [blockReason, setBlockReason] = useState('Turniej / Blokada klubowa');

    const loadCourts = useCallback(async () => {
        const res = await fetch(`${BASE}/api/admin/courts`);
        const data = await res.json();
        const list: CourtItem[] = data.courts || [];
        setCourts(list);
        if (list.length > 0 && !blockCourtId) setBlockCourtId(list[0].id);
    }, [blockCourtId]);

    useEffect(() => {
        loadCourts();
    }, [loadCourts]);

    const handleAddCourt = async (e: React.FormEvent) => {
        e.preventDefault();
        await fetch(`${BASE}/api/admin/courts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, priceDay, pricePeak, priceWeekend }),
        });
        setName('');
        await loadCourts();
    };

    const handleBlockSlot = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!blockCourtId) return;
        await fetch(`${BASE}/api/admin/courts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'block_slot',
                courtId: blockCourtId,
                startsAt: blockStart,
                reason: blockReason,
            }),
        });
        onRefreshOverview();
    };

    const handleBookingAction = async (id: string, patch: Record<string, string>) => {
        await fetch(`${BASE}/api/admin/bookings/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch),
        });
        onRefreshOverview();
    };

    const handleDeleteCourt = async (id: string) => {
        await fetch(`${BASE}/api/admin/courts?id=${id}`, { method: 'DELETE' });
        await loadCourts();
    };

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-xl font-bold text-white">Korty i Rezerwacje</h2>
                <p className="text-xs text-zinc-400">Konfiguruj cennik godzinowy kortów, zakładaj blokady oraz zarządzaj rezerwacjami graczy.</p>
            </div>

            <form onSubmit={handleAddCourt} className="rounded-xl border border-zinc-800 bg-[#111113] p-5 grid gap-3 sm:grid-cols-5 items-end">
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Nazwa kortu</label>
                    <input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="np. Kort 1 (Mondo)"
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Do 15:00 (zł)</label>
                    <input
                        type="number"
                        value={priceDay}
                        onChange={(e) => setPriceDay(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Po 15:00 (zł)</label>
                    <input
                        type="number"
                        value={pricePeak}
                        onChange={(e) => setPricePeak(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>
                <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Weekend (zł)</label>
                    <input
                        type="number"
                        value={priceWeekend}
                        onChange={(e) => setPriceWeekend(Number(e.target.value))}
                        className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>
                <button type="submit" className="rounded-lg bg-white py-2 px-4 text-xs font-bold text-black hover:bg-zinc-200">
                    + Dodaj Kort
                </button>
            </form>

            <div className="grid gap-3 sm:grid-cols-3">
                {courts.map((c) => (
                    <div key={c.id} className="rounded-xl border border-zinc-800 bg-[#111113] p-4 flex items-center justify-between">
                        <div>
                            <div className="text-sm font-bold text-white">{c.name}</div>
                            <div className="text-[11px] text-zinc-400 mt-1">
                                Dzień {c.priceDay} zł • Peak {c.pricePeak} zł • Weekend {c.priceWeekend} zł
                            </div>
                        </div>
                        <button
                            onClick={() => handleDeleteCourt(c.id)}
                            className="text-xs text-zinc-500 hover:text-red-400"
                        >
                            Usuń
                        </button>
                    </div>
                ))}
            </div>

            {courts.length > 0 && (
                <form onSubmit={handleBlockSlot} className="rounded-xl border border-zinc-800 bg-[#111113] p-5 grid gap-3 sm:grid-cols-4 items-end">
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Zablokuj kort</label>
                        <select
                            value={blockCourtId}
                            onChange={(e) => setBlockCourtId(e.target.value)}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        >
                            {courts.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Termin (1h)</label>
                        <input
                            type="datetime-local"
                            value={blockStart}
                            onChange={(e) => setBlockStart(e.target.value)}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Powód</label>
                        <input
                            value={blockReason}
                            onChange={(e) => setBlockReason(e.target.value)}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <button type="submit" className="rounded-lg border border-zinc-700 bg-black py-2 px-4 text-xs font-bold text-white hover:border-white">
                        Zablokuj termin
                    </button>
                </form>
            )}

            <div className="rounded-xl border border-zinc-800 bg-[#111113] overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-800 text-zinc-400 uppercase">
                        <tr>
                            <th className="px-4 py-3">Kort</th>
                            <th className="px-4 py-3">Termin</th>
                            <th className="px-4 py-3">Gracz</th>
                            <th className="px-4 py-3">Kwota / Status</th>
                            <th className="px-4 py-3 text-right">Akcje</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/80">
                        {bookings.map((b) => (
                            <tr key={b.id}>
                                <td className="px-4 py-3 font-semibold text-white">{b.court.name}</td>
                                <td className="px-4 py-3 text-zinc-300">{new Date(b.startsAt).toLocaleString('pl-PL')}</td>
                                <td className="px-4 py-3 text-zinc-200">{b.playerName}</td>
                                <td className="px-4 py-3 text-zinc-400">
                                    {b.pricePln} zł • {b.status} • {b.paymentStatus}
                                </td>
                                <td className="px-4 py-3 text-right space-x-2">
                                    {b.paymentStatus === 'unpaid' && (
                                        <button
                                            onClick={() => handleBookingAction(b.id, { paymentStatus: 'paid_club' })}
                                            className="rounded border border-zinc-700 px-2 py-1 text-[11px] text-white"
                                        >
                                            Opłacono
                                        </button>
                                    )}
                                    {b.status !== 'cancelled' && (
                                        <button
                                            onClick={() => handleBookingAction(b.id, { status: 'cancelled' })}
                                            className="rounded border border-zinc-800 px-2 py-1 text-[11px] text-zinc-400 hover:text-red-400"
                                        >
                                            Anuluj
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

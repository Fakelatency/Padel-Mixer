'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface CourtItem {
    id: string;
    name: string;
    surface: string;
    priceDay: number;
    pricePeak: number;
    priceWeekend: number;
}

interface BookingItem {
    id: string;
    courtId: string;
    playerName: string;
    startsAt: string;
    endsAt: string;
    pricePln: number;
    paymentStatus: string;
}

const HOURS = Array.from({ length: 15 }, (_, i) => i + 8); // 08:00 - 22:00

export default function BookingsPage() {
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [courts, setCourts] = useState<CourtItem[]>([]);
    const [bookings, setBookings] = useState<BookingItem[]>([]);
    const [playerName, setPlayerName] = useState('');
    const [selectedSlot, setSelectedSlot] = useState<{ courtId: string; hour: number } | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const loadData = useCallback(async () => {
        const res = await fetch(`${BASE}/api/bookings?date=${date}`);
        const data = await res.json();
        setCourts(data.courts || []);
        setBookings(data.bookings || []);
    }, [date]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleSeedCourts = async () => {
        await fetch(`${BASE}/api/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'seed_courts' }),
        });
        await loadData();
    };

    const handleBook = async (payOnline: boolean, provider: 'stripe' | 'payu' = 'stripe') => {
        if (!selectedSlot || !playerName.trim()) return;
        const hh = String(selectedSlot.hour).padStart(2, '0');
        const startsAt = `${date}T${hh}:00:00`;

        const res = await fetch(`${BASE}/api/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                courtId: selectedSlot.courtId,
                startsAt,
                playerName,
                payOnline,
            }),
        });
        const data = await res.json();
        if (!res.ok) {
            setMessage(data.error || 'Błąd rezerwacji');
            return;
        }

        if (payOnline && data.booking) {
            const payRes = await fetch(`${BASE}/api/payments/checkout`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    provider,
                    amountPln: data.booking.pricePln,
                    title: `Rezerwacja kortu (${date} ${hh}:00)`,
                    targetType: 'court_booking',
                    targetId: data.booking.id,
                }),
            });
            const payData = await payRes.json();
            if (payData.redirectUrl) {
                window.location.href = payData.redirectUrl;
                return;
            }
            setMessage(`Zarezerwowano! (Brak kluczy ${provider.toUpperCase()} w .env — płatność oznaczona jako oczekująca)`);
        } else {
            setMessage('Kort zarezerwowany (płatność w klubie).');
        }

        setSelectedSlot(null);
        await loadData();
    };

    return (
        <>
            <Header />
            <main className="max-w-6xl mx-auto px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-3xl font-extrabold text-white">Rezerwacja Kortów</h1>
                        <p className="text-sm text-navy-300 mt-1">
                            Opcjonalny moduł rezerwacji z płatnością w klubie lub online (Stripe / PayU)
                        </p>
                    </div>
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="rounded-lg border border-navy-600 bg-navy-900 px-3 py-2 text-sm text-white"
                    />
                </div>

                {message && (
                    <div className="mb-4 rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-xs text-gold-300">
                        {message}
                    </div>
                )}

                {courts.length === 0 ? (
                    <div className="rounded-2xl border border-navy-700 bg-navy-800/60 p-10 text-center">
                        <p className="text-navy-200 font-semibold">Brak skonfigurowanych kortów w tym klubie.</p>
                        <button onClick={handleSeedCourts} className="btn-primary text-xs px-4 py-2 mt-4">
                            Dodaj domyślne 5 kortów (Mondo)
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-2xl border border-navy-700 bg-navy-800/70">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-navy-900 text-navy-300 uppercase">
                                <tr>
                                    <th className="px-3 py-3">Godzina</th>
                                    {courts.map((c) => (
                                        <th key={c.id} className="px-3 py-3">{c.name}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-navy-700">
                                {HOURS.map((hour) => (
                                    <tr key={hour}>
                                        <td className="px-3 py-2.5 font-bold text-gold-400">
                                            {String(hour).padStart(2, '0')}:00
                                        </td>
                                        {courts.map((court) => {
                                            const booked = bookings.find(
                                                (b) =>
                                                    b.courtId === court.id &&
                                                    new Date(b.startsAt).getHours() === hour
                                            );
                                            const isSelected =
                                                selectedSlot?.courtId === court.id && selectedSlot?.hour === hour;
                                            return (
                                                <td key={court.id} className="px-2 py-1.5">
                                                    {booked ? (
                                                        <div className="rounded bg-red-500/20 border border-red-500/30 px-2 py-1.5 text-red-200 font-semibold">
                                                            Zajęte ({booked.playerName})
                                                        </div>
                                                    ) : (
                                                        <button
                                                            onClick={() => setSelectedSlot({ courtId: court.id, hour })}
                                                            className={`w-full rounded px-2 py-1.5 text-left transition ${
                                                                isSelected
                                                                    ? 'bg-gold-500 text-navy-950 font-bold'
                                                                    : 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                                            }`}
                                                        >
                                                            Wolne
                                                        </button>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {selectedSlot && (
                    <div className="mt-6 rounded-2xl border border-gold-500/40 bg-navy-800 p-5 flex flex-wrap items-center gap-3">
                        <input
                            type="text"
                            placeholder="Imię i nazwisko gracza"
                            value={playerName}
                            onChange={(e) => setPlayerName(e.target.value)}
                            className="rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-xs text-white"
                        />
                        <button onClick={() => handleBook(false)} className="btn-primary text-xs px-4 py-2">
                            Rezerwuj (płatność w klubie)
                        </button>
                        <button
                            onClick={() => handleBook(true, 'stripe')}
                            className="rounded-lg border border-sky-400/50 px-4 py-2 text-xs font-bold text-sky-300"
                        >
                            Zapłać Stripe (BLIK/P24)
                        </button>
                        <button
                            onClick={() => handleBook(true, 'payu')}
                            className="rounded-lg border border-emerald-400/50 px-4 py-2 text-xs font-bold text-emerald-300"
                        >
                            Zapłać PayU
                        </button>
                    </div>
                )}
            </main>
        </>
    );
}

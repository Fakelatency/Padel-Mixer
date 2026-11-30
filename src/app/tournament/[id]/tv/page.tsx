'use client';

import { useEffect, useState, use } from 'react';
import { Tournament } from '@/lib/types';
import { calculateStandings } from '@/lib/scoring';
import { brand } from '@/lib/brand';
import { BASE_PATH as BASE } from '@/lib/basepath';

export default function TournamentTvPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);
    const [tournament, setTournament] = useState<Tournament | null>(null);
    const [lastUpdated, setLastUpdated] = useState<string>('');

    useEffect(() => {
        let active = true;
        const fetchLive = async () => {
            try {
                const res = await fetch(`${BASE}/api/tournaments/${id}`, { cache: 'no-store' });
                if (!res.ok) return;
                const data = (await res.json()) as Tournament;
                if (active) {
                    setTournament(data);
                    setLastUpdated(new Date().toLocaleTimeString('pl-PL'));
                }
            } catch {
                // Silent retry on next tick
            }
        };

        fetchLive();
        const timer = setInterval(fetchLive, 5000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [id]);

    if (!tournament) {
        return (
            <div className="min-h-screen bg-[#060e1a] text-white flex items-center justify-center text-2xl font-bold">
                Ładowanie trybu TV...
            </div>
        );
    }

    const activeRound =
        tournament.rounds.find((r) => r.number === tournament.currentRound) ||
        tournament.rounds[tournament.rounds.length - 1];
    const standings = calculateStandings(tournament).slice(0, 10);
    const playerMap = new Map(tournament.players.map((p) => [p.id, p.name]));

    return (
        <div className="min-h-screen bg-[#060e1a] text-white p-6 sm:p-10 flex flex-col justify-between">
            <div>
                <div className="flex items-center justify-between border-b border-white/15 pb-5 mb-8">
                    <div>
                        <div className="text-xs font-bold uppercase tracking-widest text-[#f5c518]">
                            {brand.clubName} • TRYB TV NA ŻYWO
                        </div>
                        <h1 className="text-3xl sm:text-5xl font-black mt-1">{tournament.name}</h1>
                    </div>
                    <div className="text-right">
                        <span className="inline-block rounded-full bg-emerald-500/20 px-4 py-1.5 text-sm font-extrabold text-emerald-300">
                            ● LIVE • RUNDA {activeRound?.number ?? 1}
                        </span>
                        <div className="text-xs text-slate-400 mt-2">
                            Odświeżono: {lastUpdated}
                        </div>
                    </div>
                </div>

                <div className="grid gap-8 lg:grid-cols-12">
                    <div className="lg:col-span-7 space-y-4">
                        <h2 className="text-xl font-extrabold text-[#f5c518] uppercase tracking-wider">
                            Aktualne Mecze na Kortach
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {(activeRound?.matches || []).map((m) => (
                                <div
                                    key={m.id}
                                    className="rounded-2xl border border-white/15 bg-[#0d2137] p-5"
                                >
                                    <div className="flex justify-between text-xs font-bold text-sky-300 mb-3">
                                        <span>KORT {m.court}</span>
                                        <span className="uppercase">{m.status}</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="text-base font-bold leading-snug">
                                            {m.team1.playerIds.map((pid) => playerMap.get(pid) || pid).join(' / ')}
                                        </div>
                                        <div className="text-3xl font-black text-[#f5c518] shrink-0">
                                            {m.score1 ?? 0} : {m.score2 ?? 0}
                                        </div>
                                        <div className="text-base font-bold text-right leading-snug">
                                            {m.team2.playerIds.map((pid) => playerMap.get(pid) || pid).join(' / ')}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <h2 className="text-xl font-extrabold text-[#f5c518] uppercase tracking-wider mb-4">
                            Tabela na Żywo (Top 10)
                        </h2>
                        <div className="rounded-2xl border border-white/15 bg-[#0d2137] overflow-hidden">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-black/30 text-xs uppercase text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">#</th>
                                        <th className="px-4 py-3">Gracz</th>
                                        <th className="px-4 py-3 text-right">Pkt</th>
                                        <th className="px-4 py-3 text-right">W</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/10">
                                    {standings.map((row, idx) => (
                                        <tr key={row.playerId} className={idx < 3 ? 'bg-[#f5c518]/5' : ''}>
                                            <td className="px-4 py-3 font-black text-[#f5c518]">{idx + 1}</td>
                                            <td className="px-4 py-3 font-bold">{row.playerName}</td>
                                            <td className="px-4 py-3 text-right font-extrabold">{row.totalPoints}</td>
                                            <td className="px-4 py-3 text-right text-slate-300">{row.matchesWon}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

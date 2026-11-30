'use client';

import { useEffect, useState, useCallback } from 'react';
import Header from '@/components/Header';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface LeagueTeamItem {
    id: string;
    name: string;
    points: number;
    played: number;
    won: number;
    lost: number;
    setsWon: number;
    setsLost: number;
}

interface LeagueMatchItem {
    id: string;
    round: number;
    scoreText: string | null;
    status: string;
    homeTeam: { id: string; name: string };
    awayTeam: { id: string; name: string };
}

interface LeagueDivisionItem {
    id: string;
    name: string;
    promoteCount: number;
    relegateCount: number;
    teams: LeagueTeamItem[];
    matches: LeagueMatchItem[];
}

interface LeagueItem {
    id: string;
    name: string;
    season: string;
    divisions: LeagueDivisionItem[];
}

export default function LeaguesPage() {
    const [leagues, setLeagues] = useState<LeagueItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [name, setName] = useState('');
    const [season, setSeason] = useState('Wiosna 2026');
    const [teamsText, setTeamsText] = useState('');
    const [scores, setScores] = useState<Record<string, string>>({});

    const loadLeagues = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`${BASE}/api/leagues`);
            const data = await res.json();
            setLeagues(data.leagues || []);
        } catch {
            setLeagues([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadLeagues();
    }, [loadLeagues]);

    const handleCreateLeague = async (e: React.FormEvent) => {
        e.preventDefault();
        const teams = teamsText.split('\n').map((s) => s.trim()).filter(Boolean);
        const res = await fetch(`${BASE}/api/leagues`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, season, teams }),
        });
        if (res.ok) {
            setCreating(false);
            setName('');
            setTeamsText('');
            await loadLeagues();
        }
    };

    const handleSaveMatch = async (matchId: string) => {
        const scoreText = scores[matchId];
        if (!scoreText) return;
        const res = await fetch(`${BASE}/api/leagues/matches/${matchId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scoreText }),
        });
        if (res.ok) {
            await loadLeagues();
        }
    };

    return (
        <>
            <Header />
            <main className="max-w-5xl mx-auto px-4 py-8">
                <div className="flex items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-extrabold text-white">Ligi Klubowe</h1>
                        <p className="text-sm text-navy-300 mt-1">
                            Rozgrywki sezonowe z dywizjami, terminarzem i tabelą na żywo
                        </p>
                    </div>
                    <button
                        onClick={() => setCreating(!creating)}
                        className="btn-primary text-xs px-4 py-2.5"
                    >
                        {creating ? 'Zamknij' : '+ Nowa Liga'}
                    </button>
                </div>

                {creating && (
                    <form onSubmit={handleCreateLeague} className="mb-8 rounded-2xl border border-navy-600 bg-navy-800 p-6 space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <input
                                required
                                placeholder="Nazwa ligi (np. Liga Padel Baza)"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-sm text-white"
                            />
                            <input
                                placeholder="Sezon"
                                value={season}
                                onChange={(e) => setSeason(e.target.value)}
                                className="rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-sm text-white"
                            />
                        </div>
                        <textarea
                            required
                            rows={4}
                            placeholder="Pary / drużyny (każda w nowej linii, min. 2)"
                            value={teamsText}
                            onChange={(e) => setTeamsText(e.target.value)}
                            className="w-full rounded-lg bg-navy-900 border border-navy-600 px-3 py-2 text-sm text-white"
                        />
                        <button type="submit" className="btn-primary text-xs px-5 py-2.5">
                            Utwórz ligę i wygeneruj terminarz
                        </button>
                    </form>
                )}

                {loading ? (
                    <div className="text-center py-12 text-navy-300">Ładowanie lig...</div>
                ) : leagues.length === 0 ? (
                    <div className="rounded-2xl border border-navy-700 bg-navy-800/60 p-10 text-center text-navy-300">
                        Brak aktywnych lig. Kliknij „+ Nowa Liga”, aby utworzyć pierwszy sezon.
                    </div>
                ) : (
                    <div className="space-y-8">
                        {leagues.map((league) => (
                            <section key={league.id} className="rounded-2xl border border-navy-700 bg-navy-800/80 p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-xl font-extrabold text-white">{league.name}</h2>
                                    <span className="text-xs font-bold text-gold-400">{league.season}</span>
                                </div>

                                {league.divisions.map((div) => (
                                    <div key={div.id} className="mt-4 space-y-6">
                                        <h3 className="text-sm font-bold uppercase tracking-wider text-sky-300">{div.name}</h3>
                                        <div className="overflow-x-auto rounded-xl border border-navy-700">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-navy-900 text-navy-300 uppercase">
                                                    <tr>
                                                        <th className="px-3 py-2">#</th>
                                                        <th className="px-3 py-2">Para / Drużyna</th>
                                                        <th className="px-3 py-2 text-right">M</th>
                                                        <th className="px-3 py-2 text-right">W-P</th>
                                                        <th className="px-3 py-2 text-right">Sety</th>
                                                        <th className="px-3 py-2 text-right">Pkt</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-navy-700">
                                                    {div.teams.map((t, idx) => (
                                                        <tr key={t.id}>
                                                            <td className="px-3 py-2 font-bold text-gold-400">{idx + 1}</td>
                                                            <td className="px-3 py-2 font-semibold text-white">{t.name}</td>
                                                            <td className="px-3 py-2 text-right">{t.played}</td>
                                                            <td className="px-3 py-2 text-right">{t.won}-{t.lost}</td>
                                                            <td className="px-3 py-2 text-right">{t.setsWon}:{t.setsLost}</td>
                                                            <td className="px-3 py-2 text-right font-extrabold text-gold-400">{t.points}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {div.matches.map((m) => (
                                                <div key={m.id} className="rounded-xl border border-navy-700 bg-navy-900/70 p-3 text-xs">
                                                    <div className="text-[11px] text-navy-400 mb-1">Kolejka {m.round}</div>
                                                    <div className="font-bold text-white mb-2">
                                                        {m.homeTeam.name} vs {m.awayTeam.name}
                                                    </div>
                                                    {m.status === 'completed' ? (
                                                        <div className="text-emerald-300 font-bold">Wynik: {m.scoreText}</div>
                                                    ) : (
                                                        <div className="flex gap-2">
                                                            <input
                                                                type="text"
                                                                placeholder="np. 6:4, 6:3"
                                                                value={scores[m.id] || ''}
                                                                onChange={(e) => setScores({ ...scores, [m.id]: e.target.value })}
                                                                className="flex-1 rounded bg-navy-800 border border-navy-600 px-2 py-1 text-white"
                                                            />
                                                            <button
                                                                onClick={() => handleSaveMatch(m.id)}
                                                                className="btn-primary px-3 py-1"
                                                            >
                                                                Zapisz
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </section>
                        ))}
                    </div>
                )}
            </main>
        </>
    );
}

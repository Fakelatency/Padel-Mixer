'use client';

import { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface Props {
    authenticated: boolean;
    hasOwner: boolean;
    userEmail?: string;
    clubName: string;
    onSuccess: () => void;
}

export default function AdminSetupGate({
    authenticated,
    hasOwner,
    userEmail,
    clubName,
    onSuccess,
}: Props) {
    const [mode, setMode] = useState<'register' | 'login'>(hasOwner ? 'login' : 'register');
    const [name, setName] = useState('Właściciel Klubu');
    const [email, setEmail] = useState('admin@padelmixer.pl');
    const [password, setPassword] = useState('PadelAdmin123!');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const claimOwner = async () => {
        const res = await fetch(`${BASE}/api/admin/bootstrap`, { method: 'POST' });
        if (res.ok) {
            onSuccess();
        } else {
            const data = await res.json().catch(() => ({}));
            setError(data.error || 'Nie udało się przypisać uprawnień.');
        }
    };

    const handleAuthSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            if (mode === 'register') {
                const { error: signUpErr } = await authClient.signUp.email({
                    email,
                    password,
                    name,
                });
                if (signUpErr) {
                    setError(signUpErr.message || 'Błąd rejestracji');
                    setLoading(false);
                    return;
                }
            } else {
                const { error: signInErr } = await authClient.signIn.email({
                    email,
                    password,
                });
                if (signInErr) {
                    setError(signInErr.message || 'Nieprawidłowy email lub hasło');
                    setLoading(false);
                    return;
                }
            }
            if (!hasOwner) {
                await claimOwner();
            } else {
                onSuccess();
            }
        } catch {
            setError('Wystąpił błąd połączenia.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#111113] p-8">
                <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-xs font-black text-black">
                        PM
                    </div>
                    <div>
                        <div className="text-sm font-bold text-white">{clubName}</div>
                        <div className="text-[11px] text-zinc-400">Panel Administratora SaaS</div>
                    </div>
                </div>

                {authenticated && !hasOwner ? (
                    <div className="space-y-4">
                        <h1 className="text-xl font-bold text-white">Pierwsza konfiguracja klubu</h1>
                        <p className="text-xs leading-relaxed text-zinc-400">
                            Jesteś zalogowany jako <strong className="text-white">{userEmail}</strong>. Ten klub nie ma jeszcze właściciela — kliknij poniżej, aby przejąć uprawnienia administratora i odblokować panel.
                        </p>
                        {error && <div className="text-xs text-red-400">{error}</div>}
                        <button
                            onClick={claimOwner}
                            className="w-full rounded-lg bg-white py-3 text-xs font-bold uppercase tracking-wider text-black hover:bg-zinc-200 transition"
                        >
                            Przejmij rolę Właściciela Klubu
                        </button>
                    </div>
                ) : authenticated && hasOwner ? (
                    <div className="space-y-4">
                        <h1 className="text-xl font-bold text-white">Brak dostępu</h1>
                        <p className="text-xs leading-relaxed text-zinc-400">
                            Konto <strong className="text-white">{userEmail}</strong> nie ma roli właściciela ani administratora w tym klubie. Poproś właściciela o nadanie uprawnień w zakładce Zespół.
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleAuthSubmit} className="space-y-4">
                        <h1 className="text-xl font-bold text-white">
                            {hasOwner ? 'Zaloguj się do Panelu' : 'Utwórz konto Właściciela (Demo)'}
                        </h1>
                        <p className="text-xs text-zinc-400">
                            {hasOwner
                                ? 'Zaloguj się kontem właściciela lub administratora klubu.'
                                : 'Pierwsza konfiguracja: załóż konto właściciela jednym kliknięciem, aby przetestować cały panel.'}
                        </p>

                        <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-800 bg-black p-1">
                            <button
                                type="button"
                                onClick={() => setMode('register')}
                                className={`rounded-md py-1.5 text-xs font-semibold ${
                                    mode === 'register' ? 'bg-white text-black' : 'text-zinc-400'
                                }`}
                            >
                                Nowe konto
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode('login')}
                                className={`rounded-md py-1.5 text-xs font-semibold ${
                                    mode === 'login' ? 'bg-white text-black' : 'text-zinc-400'
                                }`}
                            >
                                Logowanie
                            </button>
                        </div>

                        {mode === 'register' && (
                            <input
                                required
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Imię i nazwisko"
                                className="w-full rounded-lg border border-zinc-800 bg-black px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                            />
                        )}
                        <input
                            required
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email"
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                        />
                        <input
                            required
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Hasło"
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3.5 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                        />

                        {error && <div className="text-xs text-red-400">{error}</div>}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-white py-3 text-xs font-bold uppercase tracking-wider text-black hover:bg-zinc-200 transition disabled:opacity-50"
                        >
                            {loading
                                ? 'Przetwarzanie...'
                                : mode === 'register'
                                  ? 'Utwórz konto i otwórz panel'
                                  : 'Zaloguj się'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}

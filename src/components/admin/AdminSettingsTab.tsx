'use client';

import { useState, useEffect, useCallback } from 'react';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface MemberItem {
    id: string;
    role: string;
    user: { id: string; name: string; email: string };
}

interface ClubData {
    name: string;
    slug: string;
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
}

export default function AdminSettingsTab({
    club,
    onRefresh,
}: {
    club: ClubData;
    onRefresh: () => void;
}) {
    const [form, setForm] = useState({
        name: club.name,
        logoUrl: club.logoUrl || '',
        primaryColor: club.primaryColor,
        accentColor: club.accentColor,
        plan: club.plan,
        klubyOrgSlug: club.klubyOrgSlug || '',
        paymentsEnabled: club.paymentsEnabled,
        bookingsEnabled: club.bookingsEnabled,
        paymentProvider: club.paymentProvider || 'stripe',
        stripeAccountId: club.stripeAccountId || '',
        payuPosId: club.payuPosId || '',
    });
    const [members, setMembers] = useState<MemberItem[]>([]);
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviteRole, setInviteRole] = useState('admin');
    const [notice, setNotice] = useState<string | null>(null);

    const loadMembers = useCallback(async () => {
        const res = await fetch(`${BASE}/api/admin/members`);
        if (res.ok) {
            const data = await res.json();
            setMembers(data.members || []);
        }
    }, []);

    useEffect(() => {
        loadMembers();
    }, [loadMembers]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        const res = await fetch(`${BASE}/api/admin/club`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        if (res.ok) {
            setNotice('Zapisano ustawienia klubu.');
            onRefresh();
        }
    };

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        const res = await fetch(`${BASE}/api/admin/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
        });
        const data = await res.json();
        if (res.ok) {
            setInviteEmail('');
            setNotice('Dodano członka zespołu.');
            await loadMembers();
        } else {
            setNotice(data.error || 'Błąd dodawania.');
        }
    };

    const handleRoleChange = async (memberId: string, role: string) => {
        await fetch(`${BASE}/api/admin/members`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ memberId, role }),
        });
        await loadMembers();
    };

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-xl font-bold text-white">Ustawienia Klubu, Płatności i Zespół</h2>
                <p className="text-xs text-zinc-400">White-Label, integracja kluby.org, bramki Stripe/PayU oraz uprawnienia administratorów.</p>
            </div>

            {notice && (
                <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs text-zinc-200">
                    {notice}
                </div>
            )}

            <form onSubmit={handleSave} className="rounded-xl border border-zinc-800 bg-[#111113] p-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Nazwa Klubu</label>
                        <input
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Slug na kluby.org</label>
                        <input
                            value={form.klubyOrgSlug}
                            onChange={(e) => setForm({ ...form, klubyOrgSlug: e.target.value })}
                            placeholder="baza-padel-club"
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Ścieżka / URL Logo</label>
                        <input
                            value={form.logoUrl}
                            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">Kolor główny</label>
                            <input
                                type="color"
                                value={form.primaryColor}
                                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                                className="h-9 w-full rounded border border-zinc-800 bg-black"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">Akcent</label>
                            <input
                                type="color"
                                value={form.accentColor}
                                onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                                className="h-9 w-full rounded border border-zinc-800 bg-black"
                            />
                        </div>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 border-t border-zinc-800 pt-4 text-xs">
                    <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.bookingsEnabled}
                            onChange={(e) => setForm({ ...form, bookingsEnabled: e.target.checked })}
                            className="accent-white"
                        />
                        Moduł rezerwacji kortów
                    </label>
                    <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.paymentsEnabled}
                            onChange={(e) => setForm({ ...form, paymentsEnabled: e.target.checked })}
                            className="accent-white"
                        />
                        Płatności online
                    </label>
                    <select
                        value={form.paymentProvider}
                        onChange={(e) => setForm({ ...form, paymentProvider: e.target.value })}
                        className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    >
                        <option value="stripe">Stripe (BLIK / P24 / Karty)</option>
                        <option value="payu">PayU</option>
                    </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <input
                        placeholder="Stripe Connect Account ID (opcjonalnie)"
                        value={form.stripeAccountId}
                        onChange={(e) => setForm({ ...form, stripeAccountId: e.target.value })}
                        className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                    <input
                        placeholder="PayU POS ID (opcjonalnie)"
                        value={form.payuPosId}
                        onChange={(e) => setForm({ ...form, payuPosId: e.target.value })}
                        className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                </div>

                <button type="submit" className="rounded-lg bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-zinc-200">
                    Zapisz ustawienia
                </button>
            </form>

            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-6 space-y-4">
                <h3 className="text-sm font-bold text-white">Zespół i Uprawnienia</h3>
                <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
                    <input
                        required
                        type="email"
                        placeholder="Email zarejestrowanego użytkownika"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="flex-1 rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                    <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value)}
                        className="rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    >
                        <option value="admin">Admin</option>
                        <option value="owner">Owner</option>
                        <option value="player">Player</option>
                    </select>
                    <button type="submit" className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black">
                        Dodaj
                    </button>
                </form>

                <div className="space-y-2">
                    {members.map((m) => (
                        <div key={m.id} className="flex items-center justify-between rounded-lg bg-black/50 px-3 py-2 text-xs">
                            <div>
                                <span className="font-semibold text-white">{m.user.name}</span>
                                <span className="ml-2 text-zinc-400">{m.user.email}</span>
                            </div>
                            <select
                                value={m.role}
                                onChange={(e) => handleRoleChange(m.id, e.target.value)}
                                className="rounded border border-zinc-800 bg-black px-2 py-1 text-xs text-white"
                            >
                                <option value="owner">owner</option>
                                <option value="admin">admin</option>
                                <option value="player">player</option>
                            </select>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

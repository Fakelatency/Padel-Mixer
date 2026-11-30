'use client';

import { useState } from 'react';
import { BASE_PATH as BASE } from '@/lib/basepath';

interface ClubConfig {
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
}

interface LogItem {
    id: string;
    eventType: string;
    recipient: string;
    message: string;
    status: string;
    createdAt: string;
}

export default function AdminPadlebotTab({
    club,
    notifications,
    onRefresh,
}: {
    club: ClubConfig;
    notifications: LogItem[];
    onRefresh: () => void;
}) {
    const [form, setForm] = useState({
        whatsappEnabled: club.whatsappEnabled,
        whatsappProvider: club.whatsappProvider || 'meta_cloud',
        whatsappOwnerPhone: club.whatsappOwnerPhone || '',
        whatsappPhoneNumberId: club.whatsappPhoneNumberId || '',
        whatsappAccessToken: club.whatsappAccessToken || '',
        whatsappWebhookUrl: club.whatsappWebhookUrl || '',
        notifyOnBooking: club.notifyOnBooking,
        notifyOnEventReg: club.notifyOnEventReg,
        notifyOnPayment: club.notifyOnPayment,
        notifyDailySummary: club.notifyDailySummary,
        dailySummaryHour: club.dailySummaryHour ?? 8,
    });
    const [saving, setSaving] = useState(false);
    const [simCommand, setSimCommand] = useState('raport');
    const [simReply, setSimReply] = useState<string | null>(null);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        await fetch(`${BASE}/api/admin/club`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        setSaving(false);
        onRefresh();
    };

    const handleTest = async (command?: string) => {
        const res = await fetch(`${BASE}/api/integrations/whatsapp/test`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(command ? { command } : {}),
        });
        const data = await res.json();
        setSimReply(data.message || 'Wysłano');
        onRefresh();
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-white">Padlebot — Asystent WhatsApp</h2>
                    <p className="text-xs text-zinc-400">
                        Automatyczne alerty dla właściciela oraz komendy raportowe (`raport`, `korty`, `zapisy`).
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => handleTest()}
                    className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200"
                >
                    Wyślij testowy raport
                </button>
            </div>

            <form onSubmit={handleSave} className="rounded-xl border border-zinc-800 bg-[#111113] p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                    <div>
                        <div className="text-sm font-bold text-white">Aktywuj Padlebota</div>
                        <div className="text-xs text-zinc-400">Włącza wysyłkę powiadomień na WhatsApp właściciela</div>
                    </div>
                    <input
                        type="checkbox"
                        checked={form.whatsappEnabled}
                        onChange={(e) => setForm({ ...form, whatsappEnabled: e.target.checked })}
                        className="h-5 w-5 accent-white cursor-pointer"
                    />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Numer WhatsApp Właściciela</label>
                        <input
                            type="text"
                            placeholder="+48735077481"
                            value={form.whatsappOwnerPhone}
                            onChange={(e) => setForm({ ...form, whatsappOwnerPhone: e.target.value })}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Dostawca / Transport</label>
                        <select
                            value={form.whatsappProvider}
                            onChange={(e) => setForm({ ...form, whatsappProvider: e.target.value })}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        >
                            <option value="meta_cloud">Meta WhatsApp Cloud API (SaaS / Własny numer)</option>
                            <option value="webhook">Własny Webhook (n8n / Make)</option>
                            <option value="twilio">Twilio WhatsApp API</option>
                        </select>
                    </div>
                </div>

                {form.whatsappProvider === 'webhook' ? (
                    <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Adres Webhooka (POST JSON)</label>
                        <input
                            type="url"
                            placeholder="https://twoj-n8n.pl/webhook/padlebot"
                            value={form.whatsappWebhookUrl}
                            onChange={(e) => setForm({ ...form, whatsappWebhookUrl: e.target.value })}
                            className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                        />
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">
                                Własny Phone Number ID (opcjonalnie — puste = wspólny numer SaaS)
                            </label>
                            <input
                                type="text"
                                value={form.whatsappPhoneNumberId}
                                onChange={(e) => setForm({ ...form, whatsappPhoneNumberId: e.target.value })}
                                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] text-zinc-400 mb-1">
                                Własny Access Token (opcjonalnie)
                            </label>
                            <input
                                type="password"
                                value={form.whatsappAccessToken}
                                onChange={(e) => setForm({ ...form, whatsappAccessToken: e.target.value })}
                                className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                            />
                        </div>
                    </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-zinc-800 text-xs">
                    <label className="flex items-center gap-2.5 text-zinc-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.notifyOnBooking}
                            onChange={(e) => setForm({ ...form, notifyOnBooking: e.target.checked })}
                            className="accent-white"
                        />
                        Powiadamiaj o nowej rezerwacji kortu
                    </label>
                    <label className="flex items-center gap-2.5 text-zinc-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.notifyOnEventReg}
                            onChange={(e) => setForm({ ...form, notifyOnEventReg: e.target.checked })}
                            className="accent-white"
                        />
                        Powiadamiaj o nowym zapisie na wydarzenie
                    </label>
                    <label className="flex items-center gap-2.5 text-zinc-200 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.notifyOnPayment}
                            onChange={(e) => setForm({ ...form, notifyOnPayment: e.target.checked })}
                            className="accent-white"
                        />
                        Powiadamiaj o płatności online (Stripe/PayU)
                    </label>
                    <div className="flex items-center gap-2.5 text-zinc-200">
                        <input
                            type="checkbox"
                            checked={form.notifyDailySummary}
                            onChange={(e) => setForm({ ...form, notifyDailySummary: e.target.checked })}
                            className="accent-white"
                        />
                        <span>Raport dzienny o godz.</span>
                        <input
                            type="number"
                            min={0}
                            max={23}
                            value={form.dailySummaryHour}
                            onChange={(e) => setForm({ ...form, dailySummaryHour: Number(e.target.value) })}
                            className="w-14 rounded border border-zinc-800 bg-black px-2 py-1 text-xs text-white"
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-white px-5 py-2.5 text-xs font-bold text-black hover:bg-zinc-200"
                >
                    {saving ? 'Zapisywanie...' : 'Zapisz konfigurację Padlebota'}
                </button>
            </form>

            {/* Symulator komend Padlebota */}
            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5 space-y-3">
                <div className="text-sm font-bold text-white">Symulator komend właściciela</div>
                <div className="flex flex-wrap gap-2">
                    <input
                        value={simCommand}
                        onChange={(e) => setSimCommand(e.target.value)}
                        placeholder="Wpisz komendę: raport, korty, zapisy..."
                        className="flex-1 rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
                    />
                    {['raport', 'korty', 'zapisy'].map((cmd) => (
                        <button
                            key={cmd}
                            type="button"
                            onClick={() => {
                                setSimCommand(cmd);
                                handleTest(cmd);
                            }}
                            className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-200 hover:border-white"
                        >
                            {cmd}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => handleTest(simCommand)}
                        className="rounded-lg bg-white px-4 py-2 text-xs font-bold text-black"
                    >
                        Uruchom
                    </button>
                </div>
                {simReply && (
                    <pre className="whitespace-pre-wrap rounded-lg border border-zinc-800 bg-black p-4 text-xs text-zinc-200 font-mono">
                        {simReply}
                    </pre>
                )}
            </div>

            {/* Historia logów */}
            <div className="rounded-xl border border-zinc-800 bg-[#111113] p-5">
                <h3 className="text-sm font-bold text-white mb-3">Ostatnie komunikaty Padlebota</h3>
                <div className="space-y-2">
                    {notifications.length === 0 ? (
                        <div className="text-xs text-zinc-500">Brak wysłanych wiadomości.</div>
                    ) : (
                        notifications.map((n) => (
                            <div key={n.id} className="rounded-lg border border-zinc-800/80 bg-black/50 p-3 text-xs">
                                <div className="flex justify-between text-zinc-400 mb-1">
                                    <span>{n.eventType} → {n.recipient}</span>
                                    <span className="uppercase">{n.status} • {new Date(n.createdAt).toLocaleString('pl-PL')}</span>
                                </div>
                                <div className="text-zinc-200 whitespace-pre-wrap">{n.message}</div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

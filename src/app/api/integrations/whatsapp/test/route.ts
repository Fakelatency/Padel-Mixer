import { NextRequest, NextResponse } from 'next/server';
import { requireClubAdmin } from '@/lib/admin';
import {
    buildClubDailySummary,
    handlePadlebotCommand,
    sendClubWhatsappNotification,
} from '@/lib/integrations/whatsapp';

/**
 * POST /api/integrations/whatsapp/test
 * Sends a test notification or simulates a command from the /admin panel.
 */
export async function POST(req: NextRequest) {
    const body = await req.json().catch(() => ({}));
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    const { club } = authResult;
    const message = body.command
        ? await handlePadlebotCommand(club.id, String(body.command))
        : await buildClubDailySummary(club.id);

    const result = await sendClubWhatsappNotification(club.id, 'test', message, { force: true });
    return NextResponse.json({ ok: true, message, result });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureDefaultClub } from '@/lib/tenant';
import { handlePadlebotCommand, sendClubWhatsappNotification } from '@/lib/integrations/whatsapp';

/**
 * GET /api/integrations/whatsapp/webhook
 * Meta WhatsApp Cloud API verification challenge.
 */
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
    const challenge = searchParams.get('hub.challenge');

    const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN || 'padlebot-verify';
    if (mode === 'subscribe' && token === expectedToken && challenge) {
        return new NextResponse(challenge, { status: 200 });
    }
    return NextResponse.json({ ok: true, bot: 'Padlebot WhatsApp Webhook' });
}

/**
 * POST /api/integrations/whatsapp/webhook
 * Handles inbound owner commands from Meta Cloud API OR direct simulator payloads { from, text, clubSlug }.
 */
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        let fromPhone = '';
        let text = '';

        // 1. Meta Cloud API payload
        const metaMsg = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
        if (metaMsg) {
            fromPhone = metaMsg.from || '';
            text = metaMsg.text?.body || '';
        } else {
            // 2. Direct / Twilio / Simulator payload
            fromPhone = body.from || body.From || '';
            text = body.text || body.Body || '';
        }

        if (!text) {
            return NextResponse.json({ ok: true, ignored: true });
        }

        const cleanFrom = fromPhone.replace(/[^\d]/g, '');
        let club = cleanFrom
            ? await prisma.club.findFirst({
                  where: {
                      whatsappOwnerPhone: { contains: cleanFrom.slice(-9) },
                  },
              })
            : null;

        if (!club) {
            club = await ensureDefaultClub(body.clubSlug);
        }

        const reply = await handlePadlebotCommand(club.id, text);
        await sendClubWhatsappNotification(club.id, 'command_reply', reply, {
            force: true,
            recipientOverride: fromPhone || club.whatsappOwnerPhone || 'Symulator Admina',
        });

        return NextResponse.json({ ok: true, clubId: club.id, reply });
    } catch (error) {
        console.error('[POST /api/integrations/whatsapp/webhook]', error);
        return NextResponse.json({ error: String(error) }, { status: 500 });
    }
}

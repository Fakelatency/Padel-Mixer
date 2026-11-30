import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireClubAdmin } from '@/lib/admin';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const authResult = await requireClubAdmin(searchParams.get('clubSlug'));
    if ('error' in authResult) return authResult.error;
    return NextResponse.json({ club: authResult.club });
}

export async function PATCH(req: NextRequest) {
    const body = await req.json();
    const authResult = await requireClubAdmin(body.clubSlug);
    if ('error' in authResult) return authResult.error;

    const { club } = authResult;
    const updated = await prisma.club.update({
        where: { id: club.id },
        data: {
            name: body.name ?? club.name,
            logoUrl: body.logoUrl !== undefined ? body.logoUrl : club.logoUrl,
            primaryColor: body.primaryColor ?? club.primaryColor,
            accentColor: body.accentColor ?? club.accentColor,
            plan: body.plan ?? club.plan,
            klubyOrgSlug: body.klubyOrgSlug !== undefined ? body.klubyOrgSlug : club.klubyOrgSlug,
            paymentsEnabled:
                body.paymentsEnabled !== undefined ? Boolean(body.paymentsEnabled) : club.paymentsEnabled,
            bookingsEnabled:
                body.bookingsEnabled !== undefined ? Boolean(body.bookingsEnabled) : club.bookingsEnabled,
            paymentProvider:
                body.paymentProvider !== undefined ? body.paymentProvider : club.paymentProvider,
            stripeAccountId:
                body.stripeAccountId !== undefined ? body.stripeAccountId : club.stripeAccountId,
            payuPosId: body.payuPosId !== undefined ? body.payuPosId : club.payuPosId,
            whatsappEnabled:
                body.whatsappEnabled !== undefined ? Boolean(body.whatsappEnabled) : club.whatsappEnabled,
            whatsappProvider: body.whatsappProvider ?? club.whatsappProvider,
            whatsappOwnerPhone:
                body.whatsappOwnerPhone !== undefined ? body.whatsappOwnerPhone : club.whatsappOwnerPhone,
            whatsappPhoneNumberId:
                body.whatsappPhoneNumberId !== undefined
                    ? body.whatsappPhoneNumberId
                    : club.whatsappPhoneNumberId,
            whatsappAccessToken:
                body.whatsappAccessToken !== undefined ? body.whatsappAccessToken : club.whatsappAccessToken,
            whatsappWebhookUrl:
                body.whatsappWebhookUrl !== undefined ? body.whatsappWebhookUrl : club.whatsappWebhookUrl,
            notifyOnBooking:
                body.notifyOnBooking !== undefined ? Boolean(body.notifyOnBooking) : club.notifyOnBooking,
            notifyOnEventReg:
                body.notifyOnEventReg !== undefined ? Boolean(body.notifyOnEventReg) : club.notifyOnEventReg,
            notifyOnPayment:
                body.notifyOnPayment !== undefined ? Boolean(body.notifyOnPayment) : club.notifyOnPayment,
            notifyDailySummary:
                body.notifyDailySummary !== undefined
                    ? Boolean(body.notifyDailySummary)
                    : club.notifyDailySummary,
            dailySummaryHour:
                body.dailySummaryHour !== undefined ? Number(body.dailySummaryHour) : club.dailySummaryHour,
        },
    });

    return NextResponse.json({ ok: true, club: updated });
}

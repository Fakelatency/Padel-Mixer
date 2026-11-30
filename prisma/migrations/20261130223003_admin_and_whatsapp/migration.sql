-- AlterTable
ALTER TABLE "Club" ADD COLUMN     "dailySummaryHour" INTEGER NOT NULL DEFAULT 8,
ADD COLUMN     "notifyDailySummary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "notifyOnBooking" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyOnEventReg" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyOnPayment" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "whatsappAccessToken" TEXT,
ADD COLUMN     "whatsappEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "whatsappOwnerPhone" TEXT,
ADD COLUMN     "whatsappPhoneNumberId" TEXT,
ADD COLUMN     "whatsappProvider" TEXT NOT NULL DEFAULT 'meta_cloud',
ADD COLUMN     "whatsappWebhookUrl" TEXT;

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "clubId" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'whatsapp',
    "eventType" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;

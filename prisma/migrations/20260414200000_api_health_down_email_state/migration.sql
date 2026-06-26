-- AlterTable
ALTER TABLE "api_health_endpoints" ADD COLUMN     "down_incident_started_at" TIMESTAMP(3),
ADD COLUMN     "down_email_stage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "suppress_down_emails" BOOLEAN NOT NULL DEFAULT false;

-- Replace minute-based interval with seconds (e.g. 5s checks). Migrate existing rows: minutes × 60.
ALTER TABLE "api_health_endpoints" ADD COLUMN "interval_seconds" INTEGER NOT NULL DEFAULT 300;

UPDATE "api_health_endpoints" SET "interval_seconds" = COALESCE("interval_minutes", 5) * 60;

ALTER TABLE "api_health_endpoints" DROP COLUMN "interval_minutes";

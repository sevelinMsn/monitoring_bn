-- CreateTable
CREATE TABLE "sdk_telemetry_logs" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "kind" TEXT,
    "operation" TEXT NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL,
    "http_status" INTEGER,
    "method" TEXT,
    "url" TEXT,
    "error_message" TEXT,
    "company_id" TEXT,
    "recorded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sdk_telemetry_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sdk_telemetry_logs_project_id_idx" ON "sdk_telemetry_logs"("project_id");

-- CreateIndex
CREATE INDEX "sdk_telemetry_logs_project_id_created_at_idx" ON "sdk_telemetry_logs"("project_id", "created_at");

-- AddForeignKey
ALTER TABLE "sdk_telemetry_logs" ADD CONSTRAINT "sdk_telemetry_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

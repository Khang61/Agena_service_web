ALTER TABLE "devices" ALTER COLUMN "model_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "devices_model_idx" ON "devices" USING btree ("model_id");--> statement-breakpoint
ALTER TABLE "devices" DROP COLUMN "device_name";
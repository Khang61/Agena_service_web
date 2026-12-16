CREATE TABLE "device_models" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"has_handpiece" boolean DEFAULT false NOT NULL,
	"has_laser_counter" boolean DEFAULT false NOT NULL,
	"has_software_version" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "device_models_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "tickets" ALTER COLUMN "laser_counter" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tickets" ALTER COLUMN "installed_software" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ADD COLUMN "model_id" integer;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_model_id_device_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."device_models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Danh mục dòng máy ban đầu. Chỉ Dermablate Laser có tay cầm và bộ đếm laser.
INSERT INTO "device_models" ("name", "has_handpiece", "has_laser_counter", "has_software_version") VALUES
  ('Dermablate Laser', true, true, true),
  ('Dermalux Flex MD', false, false, true),
  ('Dermalux Triwave MD', false, false, true),
  ('Dermalux Compact Lite', false, false, true),
  ('Dermalux Led Facemask', false, false, false)
ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
-- Máy cũ: tên có "Dermablate" → Dermablate Laser; tên có "Dermalux …" trùng dòng máy → dòng đó.
UPDATE "devices" SET "model_id" = (SELECT "id" FROM "device_models" WHERE "name" = 'Dermablate Laser') WHERE "model_id" IS NULL AND "device_name" ILIKE '%dermablate%';--> statement-breakpoint
UPDATE "devices" d SET "model_id" = m."id" FROM "device_models" m WHERE d."model_id" IS NULL AND lower(trim(d."device_name")) = lower(m."name");--> statement-breakpoint
-- Tên khác: giữ thành dòng máy riêng nhưng NGỪNG DÙNG (không chọn được cho máy mới); Admin sửa lại sau.
INSERT INTO "device_models" ("name", "has_handpiece", "has_laser_counter", "has_software_version", "is_active")
  SELECT DISTINCT trim("device_name"), true, true, true, false FROM "devices" WHERE "model_id" IS NULL
ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
UPDATE "devices" d SET "model_id" = m."id" FROM "device_models" m WHERE d."model_id" IS NULL AND m."name" = trim(d."device_name");

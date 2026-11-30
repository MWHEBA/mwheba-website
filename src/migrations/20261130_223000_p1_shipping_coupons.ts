import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "shipping_zones" (
      "id" serial PRIMARY KEY NOT NULL,
      "code" varchar(64) NOT NULL UNIQUE,
      "name_ar" varchar(200) NOT NULL,
      "name_en" varchar(200) NOT NULL,
      "is_active" boolean NOT NULL DEFAULT true,
      "priority" integer NOT NULL DEFAULT 100,
      "region_codes" jsonb NOT NULL DEFAULT '[]'::jsonb,
      "methods" jsonb NOT NULL DEFAULT '[]'::jsonb,
      "created_at" timestamp(3) with time zone NOT NULL DEFAULT now(),
      "updated_at" timestamp(3) with time zone NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS "shipping_zones_active_priority_idx"
      ON "shipping_zones" ("is_active", "priority", "id");

    CREATE TABLE IF NOT EXISTS "coupons" (
      "id" serial PRIMARY KEY NOT NULL,
      "code" varchar(64) NOT NULL UNIQUE,
      "is_active" boolean NOT NULL DEFAULT true,
      "discount_type" text NOT NULL CHECK ("discount_type" IN ('fixed', 'percentage')),
      "discount_value" numeric NOT NULL CHECK ("discount_value" > 0),
      "currency" varchar(8) NOT NULL DEFAULT 'EGP',
      "min_subtotal" numeric NOT NULL DEFAULT 0 CHECK ("min_subtotal" >= 0),
      "max_uses" integer CHECK ("max_uses" IS NULL OR "max_uses" > 0),
      "used_count" integer NOT NULL DEFAULT 0 CHECK ("used_count" >= 0),
      "starts_at" timestamp(3) with time zone,
      "expires_at" timestamp(3) with time zone,
      "eligible_item_types" jsonb,
      "created_at" timestamp(3) with time zone NOT NULL DEFAULT now(),
      "updated_at" timestamp(3) with time zone NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS "coupon_redemptions" (
      "id" serial PRIMARY KEY NOT NULL,
      "coupon_id" integer NOT NULL REFERENCES "coupons"("id") ON DELETE RESTRICT,
      "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
      "discount_amount" numeric NOT NULL CHECK ("discount_amount" >= 0),
      "discount_piastres" integer NOT NULL CHECK ("discount_piastres" >= 0),
      "status" text NOT NULL DEFAULT 'redeemed' CHECK ("status" IN ('redeemed', 'released')),
      "created_at" timestamp(3) with time zone NOT NULL DEFAULT now(),
      "updated_at" timestamp(3) with time zone NOT NULL DEFAULT now(),
      UNIQUE ("coupon_id", "order_id")
    );

    ALTER TABLE "orders"
      ADD COLUMN IF NOT EXISTS "coupon_code" varchar(64),
      ADD COLUMN IF NOT EXISTS "discount_amount" numeric DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "discount_piastres" integer DEFAULT 0;
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "orders"
      DROP COLUMN IF EXISTS "discount_piastres",
      DROP COLUMN IF EXISTS "discount_amount",
      DROP COLUMN IF EXISTS "coupon_code";
    DROP TABLE IF EXISTS "coupon_redemptions";
    DROP TABLE IF EXISTS "coupons";
    DROP TABLE IF EXISTS "shipping_zones";
  `);
}

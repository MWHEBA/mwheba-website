import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'enum_coupons_discount_type') THEN
        CREATE TYPE "public"."enum_coupons_discount_type" AS ENUM('fixed', 'percentage');
      END IF;
    END$$;

    ALTER TABLE "coupons" DROP CONSTRAINT IF EXISTS "coupons_discount_type_check";
    ALTER TABLE "coupons"
      ALTER COLUMN "discount_type" TYPE "public"."enum_coupons_discount_type"
      USING ("discount_type"::"public"."enum_coupons_discount_type");

    ALTER TABLE "coupons"
      ADD COLUMN IF NOT EXISTS "per_customer_limit" integer CHECK ("per_customer_limit" IS NULL OR "per_customer_limit" > 0),
      ADD COLUMN IF NOT EXISTS "eligible_product_ids" jsonb,
      ADD COLUMN IF NOT EXISTS "eligible_category_ids" jsonb;

    ALTER TABLE "coupon_redemptions"
      ADD COLUMN IF NOT EXISTS "customer_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS "line_allocations" jsonb;

    CREATE INDEX IF NOT EXISTS "coupon_redemptions_coupon_customer_status_idx"
      ON "coupon_redemptions" ("coupon_id", "customer_id", "status");

    ALTER TABLE "payload_locked_documents_rels"
      ADD COLUMN IF NOT EXISTS "shipping_zones_id" integer,
      ADD COLUMN IF NOT EXISTS "coupons_id" integer;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_shipping_zones_fk'
      ) THEN
        ALTER TABLE "payload_locked_documents_rels"
          ADD CONSTRAINT "payload_locked_documents_rels_shipping_zones_fk"
          FOREIGN KEY ("shipping_zones_id")
          REFERENCES "public"."shipping_zones"("id")
          ON DELETE cascade ON UPDATE no action;
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_coupons_fk'
      ) THEN
        ALTER TABLE "payload_locked_documents_rels"
          ADD CONSTRAINT "payload_locked_documents_rels_coupons_fk"
          FOREIGN KEY ("coupons_id")
          REFERENCES "public"."coupons"("id")
          ON DELETE cascade ON UPDATE no action;
      END IF;
    END$$;

    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_shipping_zones_id_idx"
      ON "payload_locked_documents_rels" USING btree ("shipping_zones_id");

    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_coupons_id_idx"
      ON "payload_locked_documents_rels" USING btree ("coupons_id");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "payload_locked_documents_rels_coupons_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_shipping_zones_id_idx";
    ALTER TABLE "payload_locked_documents_rels"
      DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_coupons_fk",
      DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_shipping_zones_fk",
      DROP COLUMN IF EXISTS "coupons_id",
      DROP COLUMN IF EXISTS "shipping_zones_id";

    DROP INDEX IF EXISTS "coupon_redemptions_coupon_customer_status_idx";
    ALTER TABLE "coupon_redemptions"
      DROP COLUMN IF EXISTS "line_allocations",
      DROP COLUMN IF EXISTS "customer_id";

    ALTER TABLE "coupons"
      DROP COLUMN IF EXISTS "eligible_category_ids",
      DROP COLUMN IF EXISTS "eligible_product_ids",
      DROP COLUMN IF EXISTS "per_customer_limit";

    ALTER TABLE "coupons"
      ALTER COLUMN "discount_type" TYPE text
      USING ("discount_type"::text);
    ALTER TABLE "coupons"
      ADD CONSTRAINT "coupons_discount_type_check" CHECK ("discount_type" IN ('fixed', 'percentage'));
    DROP TYPE IF EXISTS "public"."enum_coupons_discount_type";
  `);
}

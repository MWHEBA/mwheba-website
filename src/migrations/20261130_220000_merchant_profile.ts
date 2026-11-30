import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "merchant_profile" (
      "id" serial PRIMARY KEY NOT NULL,
      "is_configured" boolean DEFAULT false,
      "store_name_ar" varchar DEFAULT 'المتجر الإلكتروني',
      "store_name_en" varchar DEFAULT 'Online Store',
      "legal_name_ar" varchar,
      "legal_name_en" varchar,
      "tagline_ar" varchar,
      "tagline_en" varchar,
      "description_ar" varchar,
      "description_en" varchar,
      "logo_id" integer REFERENCES "media"("id") ON DELETE SET NULL,
      "favicon_id" integer REFERENCES "media"("id") ON DELETE SET NULL,
      "brand_primary" varchar,
      "brand_primary_dark" varchar,
      "brand_primary_light" varchar,
      "brand_accent" varchar,
      "support_email" varchar,
      "support_phone" varchar,
      "whatsapp_number" varchar,
      "address_ar" varchar,
      "address_en" varchar,
      "enable_custom_artwork" boolean DEFAULT false,
      "enable_fixed_services" boolean DEFAULT false,
      "updated_at" timestamp(3) with time zone,
      "created_at" timestamp(3) with time zone
    );

    -- Backfill MWHEBA approved profile ONLY on existing MWHEBA deployments
    -- (detected by existing MWHEBA pages or staff), leaving clean new tenants unconfigured.
    INSERT INTO "merchant_profile" (
      "is_configured",
      "store_name_ar",
      "store_name_en",
      "legal_name_ar",
      "legal_name_en",
      "tagline_ar",
      "tagline_en",
      "description_ar",
      "description_en",
      "enable_custom_artwork",
      "enable_fixed_services",
      "created_at",
      "updated_at"
    )
    SELECT
      true,
      'وكالة موهبة',
      'MWHEBA Agency',
      'وكالة موهبة للدعاية والإعلان',
      'MWHEBA Agency',
      'تصميم الهوية، تطوير المنصات وهدايا الشركات',
      'Branding, Digital Platforms & Merchandise',
      'وكالة رائدة في مصر لخدمات الهوية التجارية، تطوير المواقع والتطبيقات، وتوريد وتصنيع هدايا الشركات والمطبوعات الدعائية.',
      'Leading agency delivering branding, web engineering, digital marketing, and premium corporate merchandise in Egypt.',
      true,
      true,
      now(),
      now()
    WHERE NOT EXISTS (SELECT 1 FROM "merchant_profile")
      AND (
        EXISTS (SELECT 1 FROM "users" WHERE "email" ILIKE '%mwheba%')
        OR EXISTS (SELECT 1 FROM "pages" LIMIT 1)
      );
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "merchant_profile";
  `);
}

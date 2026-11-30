import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE "order_notification_outbox" (
      "id" serial PRIMARY KEY NOT NULL,
      "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
      "order_number" varchar(64) NOT NULL,
      "kind" text NOT NULL DEFAULT 'order_confirmation',
      "recipient_email" varchar(320) NOT NULL,
      "locale" varchar(8) NOT NULL DEFAULT 'ar',
      "message_id" varchar(255) NOT NULL,
      "status" text NOT NULL CHECK (
        "status" IN (
          'pending',
          'sending',
          'sent',
          'failed_permanent',
          'uncertain_delivery',
          'skipped_review_mode'
        )
      ),
      "attempts" integer NOT NULL DEFAULT 0,
      "max_attempts" integer NOT NULL DEFAULT 3,
      "lease_expires_at" timestamp(3) with time zone,
      "next_retry_at" timestamp(3) with time zone,
      "last_error" text,
      "smtp_response" text,
      "sent_at" timestamp(3) with time zone,
      "created_at" timestamp(3) with time zone NOT NULL DEFAULT now(),
      "updated_at" timestamp(3) with time zone NOT NULL DEFAULT now(),
      UNIQUE ("order_id", "kind")
    );

    CREATE INDEX "order_notification_outbox_status_retry_idx"
      ON "order_notification_outbox" ("status", "next_retry_at");
    CREATE INDEX "order_notification_outbox_lease_idx"
      ON "order_notification_outbox" ("lease_expires_at")
      WHERE "status" = 'sending';
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "order_notification_outbox";
  `);
}

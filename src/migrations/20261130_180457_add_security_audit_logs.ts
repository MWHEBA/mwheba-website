import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_security_audit_logs_event" AS ENUM(
      'login_success',
      'login_failed',
      'account_locked',
      'logout',
      'password_reset_requested',
      'password_reset_completed',
      'password_changed',
      'role_changed',
      'sessions_revoked',
      'step_up_succeeded',
      'step_up_failed',
      'rate_limit_blocked',
      'access_denied'
    );

    CREATE TYPE "public"."enum_security_audit_logs_severity" AS ENUM('info', 'warn', 'critical');

    CREATE TABLE "security_audit_logs" (
      "id" serial PRIMARY KEY NOT NULL,
      "event" "enum_security_audit_logs_event" NOT NULL,
      "severity" "enum_security_audit_logs_severity" DEFAULT 'info' NOT NULL,
      "actor_id" numeric,
      "actor_email" varchar,
      "target_user_id" numeric,
      "ip_address" varchar,
      "user_agent" varchar,
      "route" varchar,
      "metadata" jsonb,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE INDEX "security_audit_logs_event_idx" ON "security_audit_logs" USING btree ("event");
    CREATE INDEX "security_audit_logs_severity_idx" ON "security_audit_logs" USING btree ("severity");
    CREATE INDEX "security_audit_logs_actor_id_idx" ON "security_audit_logs" USING btree ("actor_id");
    CREATE INDEX "security_audit_logs_actor_email_idx" ON "security_audit_logs" USING btree ("actor_email");
    CREATE INDEX "security_audit_logs_target_user_id_idx" ON "security_audit_logs" USING btree ("target_user_id");
    CREATE INDEX "security_audit_logs_created_at_idx" ON "security_audit_logs" USING btree ("created_at");

    ALTER TABLE "payload_locked_documents_rels"
      ADD COLUMN IF NOT EXISTS "security_audit_logs_id" integer;

    ALTER TABLE "payload_locked_documents_rels"
      ADD CONSTRAINT "payload_locked_documents_rels_security_audit_logs_fk"
      FOREIGN KEY ("security_audit_logs_id")
      REFERENCES "public"."security_audit_logs"("id")
      ON DELETE cascade ON UPDATE no action;

    CREATE INDEX "payload_locked_documents_rels_security_audit_logs_id_idx"
      ON "payload_locked_documents_rels" USING btree ("security_audit_logs_id");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels"
      DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_security_audit_logs_fk";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_security_audit_logs_id_idx";
    ALTER TABLE "payload_locked_documents_rels"
      DROP COLUMN IF EXISTS "security_audit_logs_id";

    DROP TABLE IF EXISTS "security_audit_logs";
    DROP TYPE IF EXISTS "public"."enum_security_audit_logs_severity";
    DROP TYPE IF EXISTS "public"."enum_security_audit_logs_event";
  `);
}

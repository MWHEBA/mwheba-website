import { sql, type PostgresAdapter } from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';
import { recordSecurityAudit } from './securityAudit';

export interface RevokeSessionsOptions {
  reason: string;
  actorId?: number | null;
  actorEmail?: string | null;
  route?: string;
  req?: PayloadRequest;
}

/**
 * Immediately revokes all active database-backed sessions for a user
 * by deleting rows from Payload's `users_sessions` table.
 * Reuses the active request transaction when called inside a Payload hook
 * to avoid row-lock deadlocks.
 */
export async function revokeUserSessions(
  payload: Payload,
  userId: number,
  options: RevokeSessionsOptions
): Promise<void> {
  const db = payload.db as unknown as PostgresAdapter;
  const transactionID = options.req ? await options.req.transactionID : undefined;
  const tx = transactionID == null ? undefined : db.sessions?.[transactionID]?.db;
  const executor = tx ?? db.drizzle;

  if (executor) {
    await executor.execute(sql`DELETE FROM "users_sessions" WHERE "_parent_id" = ${userId}`);
  }

  await recordSecurityAudit(payload, {
    event: 'sessions_revoked',
    severity: 'info',
    actorId: options.actorId ?? userId,
    actorEmail: options.actorEmail ?? undefined,
    targetUserId: userId,
    route: options.route,
    req: options.req,
    metadata: { reason: options.reason },
  });
}

/**
 * Step-up authentication (password re-verification without 2FA) for sensitive actions.
 * Verifies the authenticated user's current password and records the outcome
 * in the append-only security audit log.
 */
export async function verifyStepUpPassword(
  payload: Payload,
  user: { id: number; email: string },
  currentPassword: unknown,
  options: { action: string; route?: string; req?: PayloadRequest }
): Promise<boolean> {
  if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 128) {
    await recordSecurityAudit(payload, {
      event: 'step_up_failed',
      severity: 'warn',
      actorId: user.id,
      actorEmail: user.email,
      targetUserId: user.id,
      route: options.route,
      req: options.req,
      metadata: { action: options.action, reason: 'missing_or_invalid_format' },
    });
    return false;
  }

  try {
    const result = await payload.login({
      collection: 'users',
      data: { email: user.email, password: currentPassword },
      depth: 0,
    });

    if (!result?.user || result.user.id !== user.id) {
      await recordSecurityAudit(payload, {
        event: 'step_up_failed',
        severity: 'warn',
        actorId: user.id,
        actorEmail: user.email,
        targetUserId: user.id,
        route: options.route,
        req: options.req,
        metadata: { action: options.action, reason: 'identity_mismatch' },
      });
      return false;
    }

    await recordSecurityAudit(payload, {
      event: 'step_up_succeeded',
      severity: 'info',
      actorId: user.id,
      actorEmail: user.email,
      targetUserId: user.id,
      route: options.route,
      req: options.req,
      metadata: { action: options.action },
    });
    return true;
  } catch {
    await recordSecurityAudit(payload, {
      event: 'step_up_failed',
      severity: 'warn',
      actorId: user.id,
      actorEmail: user.email,
      targetUserId: user.id,
      route: options.route,
      req: options.req,
      metadata: { action: options.action, reason: 'invalid_password' },
    });
    return false;
  }
}

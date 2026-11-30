import type { Payload, PayloadRequest } from 'payload';
import { resolveClientIp } from '@/shared/lib/clientIp';
import { logger } from '@/shared/lib/logger';

export type SecurityAuditEvent =
  | 'login_success'
  | 'login_failed'
  | 'account_locked'
  | 'logout'
  | 'password_reset_requested'
  | 'password_reset_completed'
  | 'password_changed'
  | 'role_changed'
  | 'sessions_revoked'
  | 'step_up_succeeded'
  | 'step_up_failed'
  | 'rate_limit_blocked'
  | 'access_denied';

export type SecurityAuditSeverity = 'info' | 'warn' | 'critical';

export interface RecordSecurityAuditInput {
  event: SecurityAuditEvent;
  severity?: SecurityAuditSeverity;
  actorId?: number | null;
  actorEmail?: string | null;
  targetUserId?: number | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  route?: string | null;
  metadata?: Record<string, unknown>;
  req?: PayloadRequest;
}

/**
 * Records an immutable security audit event to both PostgreSQL (security-audit-logs)
 * and structured JSON logs. Never throws to avoid interrupting auth/request handling
 * if the audit sink experiences transient errors.
 */
export async function recordSecurityAudit(
  payload: Payload,
  input: RecordSecurityAuditInput
): Promise<void> {
  const severity = input.severity ?? 'info';
  const headers = input.req?.headers;
  const ipAddress =
    input.ipAddress ?? (headers ? resolveClientIp(headers) : undefined);
  const userAgent =
    input.userAgent ??
    (headers && typeof headers.get === 'function'
      ? headers.get('user-agent')?.slice(0, 300) ?? undefined
      : undefined);

  const logMeta = {
    module: 'security-audit',
    event: input.event,
    actorId: input.actorId ?? undefined,
    actorEmail: input.actorEmail ?? undefined,
    targetUserId: input.targetUserId ?? undefined,
    ipAddress,
    route: input.route ?? undefined,
    ...(input.metadata ?? {}),
  };

  if (severity === 'critical' || severity === 'warn') {
    logger.warn(`Security audit: ${input.event}`, logMeta);
  } else {
    logger.info(`Security audit: ${input.event}`, logMeta);
  }

  try {
    await payload.create({
      collection: 'security-audit-logs',
      overrideAccess: true,
      req: input.req,
      data: {
        event: input.event,
        severity,
        actorId: input.actorId ?? undefined,
        actorEmail: input.actorEmail ?? undefined,
        targetUserId: input.targetUserId ?? undefined,
        ipAddress,
        userAgent,
        route: input.route ?? undefined,
        metadata: input.metadata ?? undefined,
      },
    });
  } catch (err) {
    logger.error('Failed to persist security audit log entry', {
      event: input.event,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

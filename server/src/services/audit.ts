import { prisma } from '../config/prisma';
import { Request } from 'express';

/** Writes an admin audit-log entry. Fire-and-forget safe (errors swallowed). */
export async function audit(
  req: Request,
  action: string,
  entityType?: string,
  entityId?: string,
  metadata?: unknown,
) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        actorId: req.user?.sub ?? null,
        actorEmail: req.user?.email ?? null,
        action,
        entityType: entityType ?? null,
        entityId: entityId ?? null,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ipAddress: req.ip ?? null,
      },
    });
  } catch {
    // Auditing must never break the request.
  }
}

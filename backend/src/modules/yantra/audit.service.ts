/**
 * Krishi Yantra Audit Service — Immutable Action Logger
 *
 * Yeh file provider verification, listing approval, KYC actions, booking transitions,
 * aur admin moderation ke audit logs MongoDB `YantraAuditLog` collection mein save karti hai.
 */
import { Types } from 'mongoose';
import { YantraAuditLog, YantraAuditAction } from '../../models/YantraAuditLog';

export interface RecordYantraAuditInput {
  actorUserId?: Types.ObjectId | string;
  actorRole: 'farmer' | 'provider' | 'admin' | 'system';
  actionType: YantraAuditAction;
  targetCollection: string;
  targetId: string | Types.ObjectId;
  previousValue?: unknown;
  newValue?: unknown;
  reason?: string;
}

/**
 * Sensitive Krishi Yantra operations ke liye immutable audit trail entry record karta hai.
 * Yahan kabhi secrets, JWTs, passwords, ya private KYC file buffers store nahi kiye jaate.
 */
export async function recordYantraAuditLog(input: RecordYantraAuditInput): Promise<void> {
  try {
    await YantraAuditLog.create({
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      actionType: input.actionType,
      targetCollection: input.targetCollection,
      targetId: String(input.targetId),
      previousValue: input.previousValue,
      newValue: input.newValue,
      reason: input.reason,
      timestamp: new Date(),
    });
  } catch (err) {
    // Non-fatal guard taaki log likhne mein koi error aaye toh primary DB state kharab na ho
    console.error('[YantraAuditLog] Failed to record audit entry:', (err as Error).message);
  }
}

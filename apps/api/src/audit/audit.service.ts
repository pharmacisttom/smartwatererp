import { Injectable } from '@nestjs/common';
import type { Prisma } from '@smartwater/database';
import { buildPaginationMeta } from '@smartwater/utils';
import { PrismaService } from '../prisma/prisma.module';

export interface RecordAuditParams {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string | null;
  requestId?: string | null;
}

export interface RecordSecurityParams {
  userId?: string | null;
  email?: string | null;
  eventType: string;
  severity?: 'INFO' | 'WARN' | 'HIGH';
  detail: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async recordAudit(
    params: RecordAuditParams,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    await client.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorEmail: params.actorEmail ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        beforeJson: params.beforeJson !== undefined ? (params.beforeJson as Prisma.InputJsonValue) : undefined,
        afterJson: params.afterJson !== undefined ? (params.afterJson as Prisma.InputJsonValue) : undefined,
        ipAddress: params.ipAddress ?? null,
        requestId: params.requestId ?? null,
      },
    });
  }

  async recordSecurity(params: RecordSecurityParams): Promise<void> {
    await this.prisma.securityLog.create({
      data: {
        userId: params.userId ?? null,
        email: params.email ?? null,
        eventType: params.eventType,
        severity: params.severity ?? 'INFO',
        detail: params.detail.slice(0, 500),
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ? params.userAgent.slice(0, 255) : null,
        requestId: params.requestId ?? null,
      },
    });
  }

  async listAuditLogs(query: {
    page?: string;
    limit?: string;
    entityType?: string;
    entityId?: string;
    action?: string;
    search?: string;
  }) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
    const where: Prisma.AuditLogWhereInput = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.entityId ? { entityId: query.entityId } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.search
        ? {
            OR: [
              { actorEmail: { contains: query.search } },
              { entityType: { contains: query.search } },
              { entityId: { contains: query.search } },
              { action: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }

  async listSecurityLogs(query: {
    page?: string;
    limit?: string;
    eventType?: string;
    severity?: string;
  }) {
    const page = Math.max(1, Number(query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20)));
    const where: Prisma.SecurityLogWhereInput = {
      ...(query.eventType ? { eventType: query.eventType } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.securityLog.count({ where }),
      this.prisma.securityLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { items, meta: buildPaginationMeta(total, page, limit) };
  }
}

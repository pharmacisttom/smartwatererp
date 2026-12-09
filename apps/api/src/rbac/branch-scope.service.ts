import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '@smartwater/types';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class BranchScopeService {
  constructor(private readonly auditService: AuditService) {}

  /**
   * Returns a branch filter clause when user is restricted to assigned branches.
   */
  getAllowedBranchFilter(user: AuthenticatedUser): string[] | null {
    if (user.effectiveDataScope === 'ALL_COMPANIES' || user.effectiveDataScope === 'COMPANY') {
      return null;
    }
    return user.allowedBranchIds;
  }

  /**
   * Enforces branch isolation and records a SecurityLog on cross-branch attempts.
   */
  async assertBranchAccess(
    user: AuthenticatedUser,
    targetBranchId: string,
    context: { entityType: string; entityId?: string; ipAddress?: string; requestId?: string },
  ): Promise<void> {
    if (user.effectiveDataScope === 'ALL_COMPANIES' || user.effectiveDataScope === 'COMPANY') {
      return;
    }
    if (!user.allowedBranchIds.includes(targetBranchId)) {
      await this.auditService.recordSecurity({
        userId: user.id,
        email: user.email,
        eventType: 'BRANCH_SCOPE_VIOLATION',
        severity: 'HIGH',
        detail: `Cross-branch access denied for ${context.entityType} (${context.entityId ?? 'new'}) in branch ${targetBranchId}`,
        ipAddress: context.ipAddress ?? null,
        requestId: context.requestId ?? null,
      });
      throw new ForbiddenException({
        code: 'FORBIDDEN_BRANCH_SCOPE',
        message: 'ไม่อนุญาตให้เข้าถึงข้อมูลนอกสาขาที่ได้รับสิทธิ์',
      });
    }
  }
}

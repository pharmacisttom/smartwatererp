import { Controller, Get, Injectable, Module, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '@smartwater/types';
import { PrismaService } from '../prisma/prisma.module';
import { RedisService } from '../redis/redis.module';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';
import { BranchScopeService } from '../rbac/branch-scope.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly branchScope: BranchScopeService,
  ) {}

  async getSummary(user: AuthenticatedUser) {
    const allowedBranches = this.branchScope.getAllowedBranchFilter(user);
    const companyFilter = user.effectiveDataScope === 'ALL_COMPANIES' ? {} : { companyId: user.companyId };
    const branchScopedWhere =
      allowedBranches !== null ? { ...companyFilter, branchId: { in: allowedBranches } } : companyFilter;
    const branchTableWhere =
      allowedBranches !== null ? { ...companyFilter, id: { in: allowedBranches } } : companyFilter;

    const [
      companiesTotal,
      companiesActive,
      branchesTotal,
      branchesActive,
      productsTotal,
      productsActive,
      customersTotal,
      customersActive,
      rolesTotal,
      usersTotal,
      productsByCategoryRaw,
      customersByTypeRaw,
      recentAuditLogs,
      redisStatus,
    ] = await Promise.all([
      this.prisma.company.count(),
      this.prisma.company.count({ where: { isActive: true } }),
      this.prisma.branch.count({ where: branchTableWhere }),
      this.prisma.branch.count({ where: { ...branchTableWhere, isActive: true } }),
      this.prisma.product.count({ where: companyFilter }),
      this.prisma.product.count({ where: { ...companyFilter, isActive: true } }),
      this.prisma.customer.count({ where: branchScopedWhere }),
      this.prisma.customer.count({ where: { ...branchScopedWhere, isActive: true } }),
      this.prisma.role.count({ where: { isActive: true } }),
      this.prisma.user.count({ where: { ...companyFilter, isActive: true } }),
      this.prisma.product.groupBy({
        by: ['categoryId'],
        where: { ...companyFilter, isActive: true },
        _count: { _all: true },
      }),
      this.prisma.customer.groupBy({
        by: ['customerType'],
        where: { ...branchScopedWhere, isActive: true },
        _count: { _all: true },
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.redis.ping(),
    ]);

    const categories = await this.prisma.productCategory.findMany({
      select: { id: true, nameTh: true, nameEn: true },
    });
    const catNameMap = new Map(categories.map((c) => [c.id, c]));

    return {
      kpis: {
        companiesTotal,
        companiesActive,
        branchesTotal,
        branchesActive,
        productsTotal,
        productsActive,
        customersTotal,
        customersActive,
        rolesTotal,
        usersTotal,
      },
      productsByCategory: productsByCategoryRaw.map((row) => ({
        categoryId: row.categoryId,
        nameTh: catNameMap.get(row.categoryId)?.nameTh ?? row.categoryId,
        nameEn: catNameMap.get(row.categoryId)?.nameEn ?? row.categoryId,
        count: row._count._all,
      })),
      customersByType: customersByTypeRaw.map((row) => ({
        customerType: row.customerType,
        count: row._count._all,
      })),
      recentAuditLogs,
      health: {
        database: 'UP',
        redis: redisStatus,
        timestamp: new Date().toISOString(),
      },
    };
  }
}

@ApiTags('Dashboard')
@Controller('dashboard')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @RequirePermissions('dashboard.read')
  getSummary(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getSummary(user);
  }
}

@Module({
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}

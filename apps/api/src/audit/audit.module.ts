import {
  Controller,
  Get,
  Global,
  Module,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../common/decorators/auth.decorators';
import { SessionAuthGuard, PermissionsGuard } from '../rbac/rbac.guards';
import { AuditService } from './audit.service';

export { AuditService, type RecordAuditParams, type RecordSecurityParams } from './audit.service';

@ApiTags('Audit')
@Controller()
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('audit-logs')
  @RequirePermissions('audit.read')
  listAuditLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('action') action?: string,
    @Query('search') search?: string,
    @Req() _req?: unknown,
  ) {
    return this.auditService.listAuditLogs({ page, limit, entityType, entityId, action, search });
  }

  @Get('security-logs')
  @RequirePermissions('audit.read')
  listSecurityLogs(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('eventType') eventType?: string,
    @Query('severity') severity?: string,
  ) {
    return this.auditService.listSecurityLogs({ page, limit, eventType, severity });
  }
}

@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}

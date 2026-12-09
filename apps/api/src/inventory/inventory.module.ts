import { Body, Controller, Get, Module, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '@smartwater/types';
import {
  createStockCountSchema,
  stockIssueSchema,
  stockReceiveSchema,
  stockTransferSchema,
} from '@smartwater/validation';
import { CurrentUser, RequirePermissions } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CsrfGuard, PermissionsGuard, SessionAuthGuard } from '../rbac/rbac.guards';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory')
@Controller('inventory')
@UseGuards(SessionAuthGuard, CsrfGuard, PermissionsGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('balances')
  @RequirePermissions('inventory.read')
  listBalances(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.inventoryService.listBalances(query, user);
  }

  @Get('lots')
  @RequirePermissions('inventory.read')
  listLots(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.inventoryService.listLots(query, user);
  }

  @Get('ledger')
  @RequirePermissions('inventory.read')
  listLedger(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.inventoryService.listLedger(query, user);
  }

  @Get('barcode/:code')
  @RequirePermissions('inventory.read')
  lookupBarcode(@Param('code') code: string, @CurrentUser() user: AuthenticatedUser) {
    return this.inventoryService.lookupBarcode(code, user);
  }

  @Post('receive')
  @RequirePermissions('inventory.receive')
  receive(
    @Body(new ZodValidationPipe(stockReceiveSchema)) body: ReturnType<typeof stockReceiveSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.inventoryService.receiveStock(body, user, req);
  }

  @Post('issue')
  @RequirePermissions('inventory.issue')
  issue(
    @Body(new ZodValidationPipe(stockIssueSchema)) body: ReturnType<typeof stockIssueSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.inventoryService.issueStock(body, user, req);
  }

  @Post('transfer')
  @RequirePermissions('inventory.transfer')
  transfer(
    @Body(new ZodValidationPipe(stockTransferSchema)) body: ReturnType<typeof stockTransferSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.inventoryService.transferStock(body, user, req);
  }

  @Get('counts')
  @RequirePermissions('inventory.read')
  listCounts(@Query() query: Record<string, unknown>, @CurrentUser() user: AuthenticatedUser) {
    return this.inventoryService.listCounts(query, user);
  }

  @Post('counts')
  @RequirePermissions('inventory.count')
  createCount(
    @Body(new ZodValidationPipe(createStockCountSchema)) body: ReturnType<typeof createStockCountSchema.parse>,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.inventoryService.createCount(body, user, req);
  }

  @Post('counts/:id/post')
  @RequirePermissions('inventory.count')
  postCount(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.inventoryService.postCount(id, user, req);
  }
}

@Module({
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}

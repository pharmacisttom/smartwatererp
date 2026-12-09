import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '@smartwater/types';
import {
  CsrfGuard,
  PermissionsGuard,
  hashSessionToken,
  resolveEffectiveScope,
} from './rbac.guards';
import { BranchScopeService } from './branch-scope.service';

function makeContext(req: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => (() => undefined),
    getClass: () => class Dummy {},
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('RBAC, CSRF & BranchScope Unit Tests', () => {
  it('hashes session tokens deterministically with SHA-256 hex', () => {
    const hash = hashSessionToken('abc123');
    expect(hash).toHaveLength(64);
    expect(hash).not.toBe('abc123');
    expect(hashSessionToken('abc123')).toBe(hash);
  });

  it('resolves widest effective DataScope across multiple roles', () => {
    expect(resolveEffectiveScope([])).toBe('OWN_ONLY');
    expect(resolveEffectiveScope(['ASSIGNED_BRANCHES', 'COMPANY'])).toBe('COMPANY');
    expect(resolveEffectiveScope(['ASSIGNED_BRANCHES', 'ALL_COMPANIES'])).toBe('ALL_COMPANIES');
  });

  it('rejects mutations without matching X-CSRF-Token and logs security event', async () => {
    const reflector = { getAllAndOverride: () => false } as unknown as Reflector;
    const recordSecurity = jest.fn().mockResolvedValue(undefined);
    const guard = new CsrfGuard(reflector, { recordSecurity } as never);

    const ctx = makeContext({
      method: 'POST',
      url: '/api/v1/products',
      headers: { 'x-csrf-token': 'wrong' },
      user: { id: 'u1', email: 'a@demo.local', csrfToken: 'expected-token' },
      ip: '127.0.0.1',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    expect(recordSecurity).toHaveBeenCalledTimes(1);

    const okCtx = makeContext({
      method: 'POST',
      url: '/api/v1/products',
      headers: { 'x-csrf-token': 'expected-token' },
      user: { id: 'u1', email: 'a@demo.local', csrfToken: 'expected-token' },
    });
    await expect(guard.canActivate(okCtx)).resolves.toBe(true);
  });

  it('enforces @RequirePermissions via PermissionsGuard', async () => {
    const reflector = {
      getAllAndOverride: () => ['product.create'],
    } as unknown as Reflector;
    const recordSecurity = jest.fn().mockResolvedValue(undefined);
    const guard = new PermissionsGuard(reflector, { recordSecurity } as never);

    const deniedCtx = makeContext({
      method: 'POST',
      url: '/api/v1/products',
      headers: {},
      user: { id: 'u2', email: 'viewer@demo.local', permissions: ['product.read'] },
    });
    await expect(guard.canActivate(deniedCtx)).rejects.toThrow(ForbiddenException);
    expect(recordSecurity).toHaveBeenCalledTimes(1);

    const unauthCtx = makeContext({ method: 'POST', url: '/api/v1/products', headers: {} });
    await expect(guard.canActivate(unauthCtx)).rejects.toThrow(UnauthorizedException);
  });

  it('blocks cross-branch access for ASSIGNED_BRANCHES users', async () => {
    const recordSecurity = jest.fn().mockResolvedValue(undefined);
    const branchScope = new BranchScopeService({ recordSecurity } as never);

    const branchUser: AuthenticatedUser = {
      id: 'u-cnx',
      email: 'sales.cnx@demo.smartwater.local',
      fullName: 'Sales CNX',
      userType: 'OFFICE',
      companyId: 'cmp-1',
      companyName: 'SmartWater',
      roles: [],
      effectiveDataScope: 'ASSIGNED_BRANCHES',
      permissions: ['customer.read'],
      allowedBranchIds: ['branch-cnx'],
      csrfToken: 'csrf',
    };

    expect(branchScope.getAllowedBranchFilter(branchUser)).toEqual(['branch-cnx']);
    await expect(
      branchScope.assertBranchAccess(branchUser, 'branch-cnx', { entityType: 'Customer' }),
    ).resolves.toBeUndefined();
    await expect(
      branchScope.assertBranchAccess(branchUser, 'branch-bkk', { entityType: 'Customer', entityId: 'c1' }),
    ).rejects.toThrow(ForbiddenException);
    expect(recordSecurity).toHaveBeenCalledTimes(1);
  });
});

export type DataScope = 'ALL_COMPANIES' | 'COMPANY' | 'ASSIGNED_BRANCHES' | 'OWN_ONLY';

export type UserType = 'EXECUTIVE' | 'OFFICE' | 'PRODUCTION' | 'DRIVER' | 'CUSTOMER';

export type ProductType = 'BOTTLED_WATER' | 'RETURNABLE_JUG' | 'OEM_PRODUCT' | 'PACKAGING' | 'RAW_MATERIAL';

export type CustomerType = 'INDIVIDUAL' | 'CORPORATE' | 'DISTRIBUTOR' | 'OEM';

export const PERMISSION_CODES = [
  'dashboard.read',
  'company.read',
  'company.create',
  'company.update',
  'company.deactivate',
  'branch.read',
  'branch.create',
  'branch.update',
  'branch.deactivate',
  'role.read',
  'role.create',
  'role.update',
  'role.deactivate',
  'role.permissions.update',
  'product.read',
  'product.create',
  'product.update',
  'product.deactivate',
  'product.export',
  'customer.read',
  'customer.create',
  'customer.update',
  'customer.deactivate',
  'customer.export',
  'audit.read',
  'system.health',
] as const;

export type PermissionCode = (typeof PERMISSION_CODES)[number];

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ApiErrorResponse {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
  requestId?: string;
  timestamp: string;
  path: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  userType: UserType;
  companyId: string;
  companyName: string;
  roles: Array<{
    id: string;
    code: string;
    nameTh: string;
    nameEn: string;
    dataScope: DataScope;
  }>;
  effectiveDataScope: DataScope;
  permissions: PermissionCode[];
  allowedBranchIds: string[];
  csrfToken: string;
}

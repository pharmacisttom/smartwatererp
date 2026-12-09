export type DataScope = 'ALL_COMPANIES' | 'COMPANY' | 'ASSIGNED_BRANCHES' | 'OWN_ONLY';

export type UserType = 'EXECUTIVE' | 'OFFICE' | 'PRODUCTION' | 'DRIVER' | 'CUSTOMER';

export type ProductType = 'BOTTLED_WATER' | 'RETURNABLE_JUG' | 'OEM_PRODUCT' | 'PACKAGING' | 'RAW_MATERIAL';

export type CustomerType = 'INDIVIDUAL' | 'CORPORATE' | 'DISTRIBUTOR' | 'OEM';

export type SupplierType = 'RAW_MATERIAL' | 'PACKAGING' | 'EQUIPMENT' | 'SERVICE' | 'GENERAL';

export type WarehouseType =
  | 'RAW_MATERIAL'
  | 'PACKAGING'
  | 'FINISHED_GOODS'
  | 'SPARE_PARTS'
  | 'RETURNABLE_CONTAINER'
  | 'VEHICLE';

export type QcStatus = 'PENDING' | 'RELEASED' | 'QUARANTINED' | 'REJECTED' | 'RECALLED';

export type StockMovementType =
  | 'RECEIVE'
  | 'ISSUE'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'REVERSAL';

export type StockCountStatus = 'DRAFT' | 'POSTED' | 'CANCELLED';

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
  'factory.read',
  'factory.create',
  'factory.update',
  'factory.deactivate',
  'department.read',
  'department.create',
  'department.update',
  'department.deactivate',
  'uom.read',
  'uom.manage',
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
  'supplier.read',
  'supplier.create',
  'supplier.update',
  'supplier.deactivate',
  'warehouse.read',
  'warehouse.create',
  'warehouse.update',
  'warehouse.deactivate',
  'inventory.read',
  'inventory.receive',
  'inventory.issue',
  'inventory.transfer',
  'inventory.count',
  'inventory.adjust',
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

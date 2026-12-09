import { PrismaClient } from '@prisma/client';
export declare const PERMISSION_DEFINITIONS: readonly [{
    readonly code: "dashboard.read";
    readonly module: "dashboard";
    readonly page: "overview";
    readonly action: "read";
    readonly description: "View dashboard KPIs";
}, {
    readonly code: "company.read";
    readonly module: "master";
    readonly page: "companies";
    readonly action: "read";
    readonly description: "View companies";
}, {
    readonly code: "company.create";
    readonly module: "master";
    readonly page: "companies";
    readonly action: "create";
    readonly description: "Create company";
}, {
    readonly code: "company.update";
    readonly module: "master";
    readonly page: "companies";
    readonly action: "update";
    readonly description: "Update company";
}, {
    readonly code: "company.deactivate";
    readonly module: "master";
    readonly page: "companies";
    readonly action: "deactivate";
    readonly description: "Deactivate company";
}, {
    readonly code: "branch.read";
    readonly module: "master";
    readonly page: "branches";
    readonly action: "read";
    readonly description: "View branches";
}, {
    readonly code: "branch.create";
    readonly module: "master";
    readonly page: "branches";
    readonly action: "create";
    readonly description: "Create branch";
}, {
    readonly code: "branch.update";
    readonly module: "master";
    readonly page: "branches";
    readonly action: "update";
    readonly description: "Update branch";
}, {
    readonly code: "branch.deactivate";
    readonly module: "master";
    readonly page: "branches";
    readonly action: "deactivate";
    readonly description: "Deactivate branch";
}, {
    readonly code: "role.read";
    readonly module: "admin";
    readonly page: "roles";
    readonly action: "read";
    readonly description: "View roles & permissions";
}, {
    readonly code: "role.create";
    readonly module: "admin";
    readonly page: "roles";
    readonly action: "create";
    readonly description: "Create role";
}, {
    readonly code: "role.update";
    readonly module: "admin";
    readonly page: "roles";
    readonly action: "update";
    readonly description: "Update role";
}, {
    readonly code: "role.deactivate";
    readonly module: "admin";
    readonly page: "roles";
    readonly action: "deactivate";
    readonly description: "Deactivate role";
}, {
    readonly code: "role.permissions.update";
    readonly module: "admin";
    readonly page: "roles";
    readonly action: "permissions";
    readonly description: "Assign role permissions";
}, {
    readonly code: "product.read";
    readonly module: "master";
    readonly page: "products";
    readonly action: "read";
    readonly description: "View products";
}, {
    readonly code: "product.create";
    readonly module: "master";
    readonly page: "products";
    readonly action: "create";
    readonly description: "Create product";
}, {
    readonly code: "product.update";
    readonly module: "master";
    readonly page: "products";
    readonly action: "update";
    readonly description: "Update product";
}, {
    readonly code: "product.deactivate";
    readonly module: "master";
    readonly page: "products";
    readonly action: "deactivate";
    readonly description: "Deactivate product";
}, {
    readonly code: "product.export";
    readonly module: "master";
    readonly page: "products";
    readonly action: "export";
    readonly description: "Export product CSV";
}, {
    readonly code: "customer.read";
    readonly module: "sales";
    readonly page: "customers";
    readonly action: "read";
    readonly description: "View customers";
}, {
    readonly code: "customer.create";
    readonly module: "sales";
    readonly page: "customers";
    readonly action: "create";
    readonly description: "Create customer";
}, {
    readonly code: "customer.update";
    readonly module: "sales";
    readonly page: "customers";
    readonly action: "update";
    readonly description: "Update customer";
}, {
    readonly code: "customer.deactivate";
    readonly module: "sales";
    readonly page: "customers";
    readonly action: "deactivate";
    readonly description: "Deactivate customer";
}, {
    readonly code: "customer.export";
    readonly module: "sales";
    readonly page: "customers";
    readonly action: "export";
    readonly description: "Export customer CSV";
}, {
    readonly code: "audit.read";
    readonly module: "admin";
    readonly page: "audit-logs";
    readonly action: "read";
    readonly description: "View audit & security logs";
}, {
    readonly code: "system.health";
    readonly module: "admin";
    readonly page: "system-health";
    readonly action: "read";
    readonly description: "View system health";
}];
export declare function seedDatabase(prisma: PrismaClient): Promise<void>;

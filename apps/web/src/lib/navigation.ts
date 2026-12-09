import type { PermissionCode } from '@smartwater/types';
import {
  LayoutDashboard,
  Bell,
  Factory,
  FlaskConical,
  ShieldCheck,
  Wrench,
  ShoppingCart,
  Users,
  Megaphone,
  BadgePercent,
  Boxes,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Truck,
  MapPin,
  Navigation,
  FileText,
  Receipt,
  FileSpreadsheet,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Calculator,
  ClipboardCheck,
  History as HistoryIcon,
  Ruler,
  UserCheck,
  FolderArchive,
  BarChart3,
  Building2,
  GitBranch,
  UserCog,
  Settings,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  id: string;
  labelTh: string;
  labelEn: string;
  href: string;
  icon: LucideIcon;
  permission?: PermissionCode;
  phaseBadge?: string;
}

export interface NavGroup {
  id: string;
  titleTh: string;
  titleEn: string;
  items: NavItem[];
}

export const SIDEBAR_NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    titleTh: 'ภาพรวม',
    titleEn: 'Overview',
    items: [
      { id: 'dashboard', labelTh: 'Dashboard', labelEn: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.read' },
      { id: 'notifications', labelTh: 'Notifications', labelEn: 'Notifications', href: '/modules/notifications', icon: Bell, phaseBadge: 'P01' },
    ],
  },
  {
    id: 'factory',
    titleTh: 'โรงงาน',
    titleEn: 'Factory',
    items: [
      { id: 'production', labelTh: 'การผลิต', labelEn: 'Production', href: '/modules/production', icon: Factory, phaseBadge: 'P02' },
      { id: 'quality', labelTh: 'ควบคุมคุณภาพ', labelEn: 'Quality Control', href: '/modules/quality', icon: FlaskConical, phaseBadge: 'P02' },
      { id: 'gmp', labelTh: 'GMP', labelEn: 'GMP Compliance', href: '/modules/gmp', icon: ShieldCheck, phaseBadge: 'P02' },
      { id: 'maintenance', labelTh: 'ซ่อมบำรุง', labelEn: 'Maintenance', href: '/modules/maintenance', icon: Wrench, phaseBadge: 'P06' },
    ],
  },
  {
    id: 'sales-crm',
    titleTh: 'การขายและลูกค้า',
    titleEn: 'Sales & CRM',
    items: [
      { id: 'sales', labelTh: 'การขาย', labelEn: 'Sales Orders', href: '/modules/sales', icon: ShoppingCart, phaseBadge: 'P03' },
      { id: 'customers', labelTh: 'ลูกค้า', labelEn: 'Customers', href: '/sales/customers', icon: Users, permission: 'customer.read' },
      { id: 'marketing', labelTh: 'การตลาด', labelEn: 'Marketing', href: '/modules/marketing', icon: Megaphone, phaseBadge: 'P03' },
      { id: 'promotions', labelTh: 'โปรโมชั่น', labelEn: 'Promotions', href: '/modules/promotions', icon: BadgePercent, phaseBadge: 'P03' },
    ],
  },
  {
    id: 'inventory-procurement',
    titleTh: 'คลังสินค้าและจัดซื้อ',
    titleEn: 'Inventory & Procurement',
    items: [
      { id: 'stock-balance', labelTh: 'คลังสินค้าและสต็อก', labelEn: 'Stock Balances', href: '/inventory/stock', icon: Boxes, permission: 'inventory.read' },
      { id: 'stock-ledger', labelTh: 'บัตรสต็อก (Ledger)', labelEn: 'Stock Ledger', href: '/inventory/ledger', icon: HistoryIcon, permission: 'inventory.read' },
      { id: 'stock-counts', labelTh: 'ตรวจนับสต็อก', labelEn: 'Stock Counts', href: '/inventory/counts', icon: ClipboardCheck, permission: 'inventory.read' },
      { id: 'warehouses', labelTh: 'จัดการคลังสินค้า', labelEn: 'Warehouses', href: '/inventory/warehouses', icon: PackageCheck, permission: 'warehouse.read' },
      { id: 'returnable', labelTh: 'ถังน้ำหมุนเวียน', labelEn: 'Returnable Jugs', href: '/modules/returnable-containers', icon: RefreshCw, phaseBadge: 'P04' },
      { id: 'suppliers', labelTh: 'ผู้จำหน่าย (Suppliers)', labelEn: 'Suppliers', href: '/procurement/suppliers', icon: ShoppingBag, permission: 'supplier.read' },
    ],
  },
  {
    id: 'logistics',
    titleTh: 'ขนส่ง',
    titleEn: 'Logistics',
    items: [
      { id: 'fleet', labelTh: 'จัดการรถ', labelEn: 'Fleet', href: '/modules/fleet', icon: Truck, phaseBadge: 'P04' },
      { id: 'delivery-plan', labelTh: 'วางแผนจัดส่ง', labelEn: 'Delivery Planning', href: '/modules/delivery-plan', icon: MapPin, phaseBadge: 'P04' },
      { id: 'delivery-track', labelTh: 'ติดตามการจัดส่ง', labelEn: 'Delivery Tracking', href: '/modules/delivery-track', icon: Navigation, phaseBadge: 'P04' },
    ],
  },
  {
    id: 'finance',
    titleTh: 'การเงิน',
    titleEn: 'Finance',
    items: [
      { id: 'invoices', labelTh: 'ใบแจ้งหนี้', labelEn: 'Invoices', href: '/modules/invoices', icon: FileText, phaseBadge: 'P05' },
      { id: 'billing', labelTh: 'วางบิล', labelEn: 'Billing Notes', href: '/modules/billing', icon: Receipt, phaseBadge: 'P05' },
      { id: 'tax-invoices', labelTh: 'ใบกำกับภาษี', labelEn: 'Tax Invoices', href: '/modules/tax-invoices', icon: FileSpreadsheet, phaseBadge: 'P05' },
      { id: 'ar', labelTh: 'ลูกหนี้', labelEn: 'Accounts Receivable', href: '/modules/ar', icon: ArrowDownLeft, phaseBadge: 'P05' },
      { id: 'ap', labelTh: 'เจ้าหนี้', labelEn: 'Accounts Payable', href: '/modules/ap', icon: ArrowUpRight, phaseBadge: 'P05' },
      { id: 'accounting', labelTh: 'บัญชี', labelEn: 'General Ledger', href: '/modules/accounting', icon: BookOpen, phaseBadge: 'P05' },
      { id: 'costing', labelTh: 'ต้นทุน', labelEn: 'Cost Accounting', href: '/modules/costing', icon: Calculator, phaseBadge: 'P05' },
    ],
  },
  {
    id: 'organization',
    titleTh: 'บริหารองค์กร',
    titleEn: 'Organization & Admin',
    items: [
      { id: 'employees', labelTh: 'พนักงาน', labelEn: 'Employees', href: '/modules/employees', icon: UserCheck, phaseBadge: 'P06' },
      { id: 'documents', labelTh: 'เอกสาร', labelEn: 'Documents & SOP', href: '/modules/documents', icon: FolderArchive, phaseBadge: 'P06' },
      { id: 'reports', labelTh: 'รายงาน', labelEn: 'BI Reports', href: '/modules/reports', icon: BarChart3, phaseBadge: 'P08' },
      { id: 'companies', labelTh: 'ข้อมูลบริษัท', labelEn: 'Companies', href: '/master/companies', icon: Building2, permission: 'company.read' },
      { id: 'branches', labelTh: 'ข้อมูลสาขา', labelEn: 'Branches', href: '/master/branches', icon: GitBranch, permission: 'branch.read' },
      { id: 'organization', labelTh: 'โรงงานและแผนก', labelEn: 'Factories & Depts', href: '/master/organization', icon: Factory, permission: 'factory.read' },
      { id: 'units', labelTh: 'หน่วยนับและการแปลง', labelEn: 'Units & Conversions', href: '/master/units', icon: Ruler, permission: 'uom.read' },
      { id: 'products', labelTh: 'ข้อมูลสินค้า (Master)', labelEn: 'Products Master', href: '/master/products', icon: PackageCheck, permission: 'product.read' },
      { id: 'roles', labelTh: 'ผู้ใช้งานและสิทธิ์', labelEn: 'Roles & Permissions', href: '/admin/roles', icon: UserCog, permission: 'role.read' },
      { id: 'audit-logs', labelTh: 'ประวัติการใช้งาน (Audit)', labelEn: 'Audit & Security Logs', href: '/admin/audit-logs', icon: ScrollText, permission: 'audit.read' },
      { id: 'settings', labelTh: 'ตั้งค่าระบบ', labelEn: 'System Settings', href: '/modules/settings', icon: Settings, phaseBadge: 'P01' },
    ],
  },
];

import { hasRole, type UserRole } from '@/modules/identity/access/roles';

export type AdminIconName =
  | 'dashboard'
  | 'orders'
  | 'fulfillment'
  | 'products'
  | 'categories'
  | 'coupons'
  | 'shipping'
  | 'posts'
  | 'pages'
  | 'portfolio'
  | 'media'
  | 'inquiries'
  | 'bank'
  | 'remittance'
  | 'users'
  | 'settings';

export interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  icon: AdminIconName;
  roles: UserRole[];
  badgeKey?: 'pendingOrders' | 'pendingTransfers' | 'newInquiries';
}

export interface AdminNavGroup {
  id: string;
  title: string;
  items: AdminNavItem[];
}

export interface QuickCreateItem {
  id: string;
  label: string;
  href: string;
  icon: AdminIconName;
  roles: UserRole[];
}

const ALL_STAFF: UserRole[] = [
  'super_admin',
  'operations',
  'catalog_manager',
  'marketer',
  'creative_director',
  'finance',
];

export const ROLE_LABELS_AR: Record<UserRole, string> = {
  super_admin: 'مدير النظام',
  operations: 'مسؤول التشغيل',
  catalog_manager: 'مدير الكتالوج',
  marketer: 'مسؤول التسويق والمحتوى',
  creative_director: 'المدير الإبداعي',
  finance: 'المسؤول المالي',
  customer: 'عميل',
};

export function getPrimaryRoleLabelAr(user: unknown): string {
  if (!user || typeof user !== 'object' || !('roles' in user) || !Array.isArray(user.roles)) {
    return 'فريق الإدارة';
  }
  for (const role of user.roles as UserRole[]) {
    if (role in ROLE_LABELS_AR) {
      return ROLE_LABELS_AR[role];
    }
  }
  return 'فريق الإدارة';
}

/**
 * Single source of truth for the Arabic RTL sidebar navigation and RBAC visibility.
 */
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    title: 'لوحة التحكم',
    items: [
      {
        id: 'dashboard',
        label: 'الرئيسية',
        href: '/admin',
        icon: 'dashboard',
        roles: ALL_STAFF,
      },
    ],
  },
  {
    id: 'commerce',
    title: 'المتجر الإلكتروني',
    items: [
      {
        id: 'orders',
        label: 'الطلبات والأوردرات',
        href: '/admin/collections/orders',
        icon: 'orders',
        roles: ['super_admin', 'operations', 'finance', 'creative_director'],
        badgeKey: 'pendingOrders',
      },
      {
        id: 'fulfillment',
        label: 'التنفيذ والـ Briefs',
        href: '/admin/collections/fulfillment-jobs',
        icon: 'fulfillment',
        roles: ['super_admin', 'operations', 'creative_director'],
      },
      {
        id: 'products',
        label: 'المنتجات والمخزون',
        href: '/admin/collections/products',
        icon: 'products',
        roles: ['super_admin', 'catalog_manager', 'operations'],
      },
      {
        id: 'categories',
        label: 'التصنيفات',
        href: '/admin/collections/categories',
        icon: 'categories',
        roles: ['super_admin', 'catalog_manager'],
      },
      {
        id: 'coupons',
        label: 'كوبونات الخصم',
        href: '/admin/collections/coupons',
        icon: 'coupons',
        roles: ['super_admin', 'marketer', 'operations'],
      },
      {
        id: 'shipping-zones',
        label: 'مناطق الشحن',
        href: '/admin/collections/shipping-zones',
        icon: 'shipping',
        roles: ['super_admin', 'operations'],
      },
    ],
  },
  {
    id: 'content',
    title: 'الموقع والمحتوى',
    items: [
      {
        id: 'pages',
        label: 'الصفحات',
        href: '/admin/collections/pages',
        icon: 'pages',
        roles: ['super_admin', 'marketer'],
      },
      {
        id: 'blog-posts',
        label: 'المقالات',
        href: '/admin/collections/blog-posts',
        icon: 'posts',
        roles: ['super_admin', 'marketer'],
      },
      {
        id: 'portfolio',
        label: 'معرض الأعمال',
        href: '/admin/collections/portfolio-projects',
        icon: 'portfolio',
        roles: ['super_admin', 'marketer', 'creative_director'],
      },
      {
        id: 'media',
        label: 'مكتبة الوسائط',
        href: '/admin/collections/media',
        icon: 'media',
        roles: ['super_admin', 'marketer', 'catalog_manager', 'creative_director'],
      },
      {
        id: 'inquiries',
        label: 'الاستفسارات',
        href: '/admin/collections/inquiries',
        icon: 'inquiries',
        roles: ['super_admin', 'marketer', 'operations'],
        badgeKey: 'newInquiries',
      },
    ],
  },
  {
    id: 'finance',
    title: 'المالية والتحصيل',
    items: [
      {
        id: 'bank-transfers',
        label: 'التحويلات البنكية',
        href: '/admin/collections/bank-transfers',
        icon: 'bank',
        roles: ['super_admin', 'finance'],
        badgeKey: 'pendingTransfers',
      },
      {
        id: 'courier-remittances',
        label: 'تسويات المناديب (COD)',
        href: '/admin/collections/courier-remittances',
        icon: 'remittance',
        roles: ['super_admin', 'finance', 'operations'],
      },
    ],
  },
  {
    id: 'settings',
    title: 'الإعدادات والنظام',
    items: [
      {
        id: 'users',
        label: 'المستخدمون والصلاحيات',
        href: '/admin/collections/users',
        icon: 'users',
        roles: ['super_admin', 'finance'],
      },
      {
        id: 'merchant-profile',
        label: 'بيانات المنشأة',
        href: '/admin/globals/merchant-profile',
        icon: 'settings',
        roles: ['super_admin'],
      },
      {
        id: 'commerce-settings',
        label: 'إعدادات التجارة',
        href: '/admin/globals/commerce-settings',
        icon: 'settings',
        roles: ['super_admin', 'operations'],
      },
      {
        id: 'navigation',
        label: 'قوائم الموقع',
        href: '/admin/globals/navigation',
        icon: 'settings',
        roles: ['super_admin', 'marketer'],
      },
    ],
  },
];

export const QUICK_CREATE_ITEMS: QuickCreateItem[] = [
  {
    id: 'new-product',
    label: 'إضافة منتج جديد',
    href: '/admin/collections/products/create',
    icon: 'products',
    roles: ['super_admin', 'catalog_manager'],
  },
  {
    id: 'new-post',
    label: 'إضافة مقال جديد',
    href: '/admin/collections/blog-posts/create',
    icon: 'posts',
    roles: ['super_admin', 'marketer'],
  },
  {
    id: 'new-page',
    label: 'إضافة صفحة جديدة',
    href: '/admin/collections/pages/create',
    icon: 'pages',
    roles: ['super_admin', 'marketer'],
  },
  {
    id: 'new-coupon',
    label: 'إضافة كوبون خصم',
    href: '/admin/collections/coupons/create',
    icon: 'coupons',
    roles: ['super_admin', 'marketer', 'operations'],
  },
];

export function filterNavGroupsForUser(user: unknown): AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasRole(user, item.roles)),
  })).filter((group) => group.items.length > 0);
}

export function filterQuickCreateForUser(user: unknown): QuickCreateItem[] {
  return QUICK_CREATE_ITEMS.filter((item) => hasRole(user, item.roles));
}

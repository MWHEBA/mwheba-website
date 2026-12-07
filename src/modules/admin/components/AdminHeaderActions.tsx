'use client';

import { Popup, PopupList, useAuth, useConfig } from '@payloadcms/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import type { User } from '@/payload-types';
import { filterQuickCreateForUser, type AdminIconName } from '../config/navigation';
import type { AdminNavBadges } from '../endpoints/navBadges';
import { AdminIcon } from './AdminIcon';
import adminStyles from '@/modules/admin/styles/admin.module.css';
import styles from '@/modules/admin/styles/adminShell.module.css';

interface HeaderNotificationItem {
  id: string;
  label: string;
  count: number;
  href: string;
  icon: AdminIconName;
}

/**
 * Unified AppHeader action cluster: role-gated live notifications bell,
 * "+ إضافة جديد" menu, View Storefront, and Logout links.
 */
export function AdminHeaderActions() {
  const { user } = useAuth<User>();
  const { config } = useConfig();
  const pathname = usePathname() || '/admin';
  const [badges, setBadges] = useState<AdminNavBadges>({});
  const quickItems = filterQuickCreateForUser(user);

  useEffect(() => {
    if (!user) return;
    const abort = new AbortController();
    const endpoint = `${config.routes.api}/admin-nav-badges`;
    void fetch(endpoint, { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (data?.badges) setBadges(data.badges as AdminNavBadges);
      })
      .catch(() => undefined);
    return () => abort.abort();
  }, [config.routes.api, pathname, user]);

  if (!user) return null;

  const notificationItems: HeaderNotificationItem[] = [];
  if (typeof badges.pendingOrders === 'number') {
    notificationItems.push({
      id: 'orders',
      label: 'طلبات قيد المتابعة',
      count: badges.pendingOrders,
      href: '/admin/ops-orders',
      icon: 'orders',
    });
  }
  if (typeof badges.pendingTransfers === 'number') {
    notificationItems.push({
      id: 'transfers',
      label: 'تحويلات بنكية للمراجعة',
      count: badges.pendingTransfers,
      href: '/admin/ops-finance?section=bank',
      icon: 'bank',
    });
  }
  if (typeof badges.newInquiries === 'number') {
    notificationItems.push({
      id: 'inquiries',
      label: 'استفسارات جديدة',
      count: badges.newInquiries,
      href: '/admin/collections/inquiries',
      icon: 'inquiries',
    });
  }

  const totalAlerts = notificationItems.reduce((sum, item) => sum + item.count, 0);
  const badgeText = totalAlerts > 99 ? '99+' : String(totalAlerts);

  return (
    <div className={styles.headerActions}>
      {notificationItems.length > 0 ? (
        <Popup
          buttonType="custom"
          button={
            <span
              className={styles.notifBtn}
              aria-label={
                totalAlerts > 0 ? `الإشعارات (${totalAlerts})` : 'الإشعارات والتنبيهات'
              }
              title="الإشعارات والتنبيهات"
            >
              <AdminIcon name="bell" size={17} strokeWidth={1.9} />
              {totalAlerts > 0 ? (
                <span className={styles.notifBadge}>{badgeText}</span>
              ) : null}
            </span>
          }
          horizontalAlign="left"
          verticalAlign="bottom"
          caret={false}
          portalClassName={styles.popupPortal}
          render={({ close }) => (
            <div className={styles.notifPanel} dir="rtl">
              <div className={styles.notifPanelHeader}>الإشعارات والتنبيهات</div>
              {totalAlerts === 0 ? (
                <p className={styles.notifEmpty}>لا توجد تنبيهات معلّقة حالياً.</p>
              ) : (
                <div className={styles.notifList}>
                  {notificationItems.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={close}
                      className={styles.notifRow}
                    >
                      <span className={styles.notifRowLabel}>
                        <AdminIcon name={item.icon} size={15} />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`${styles.notifRowCount}${
                          item.count > 0 ? ` ${styles.notifRowCountActive}` : ''
                        }`}
                      >
                        {item.count}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        />
      ) : null}

      {quickItems.length > 0 ? (
        <Popup
          buttonType="custom"
          button={
            <span className={`${adminStyles.btn} ${adminStyles.btnPrimary} ${styles.headerCreateBtn}`}>
              + إضافة جديد
            </span>
          }
          horizontalAlign="left"
          verticalAlign="bottom"
          caret={false}
          portalClassName={styles.popupPortal}
          render={({ close }) => (
            <PopupList.ButtonGroup textAlign="left">
              {quickItems.map((item) => (
                <PopupList.Button
                  key={item.id}
                  href={item.href}
                  onClick={close}
                >
                  <span className={styles.popupItemInner}>
                    <AdminIcon name={item.icon} size={15} />
                    <span>{item.label}</span>
                  </span>
                </PopupList.Button>
              ))}
            </PopupList.ButtonGroup>
          )}
        />
      ) : null}

      <Link
        href="/ar"
        target="_blank"
        rel="noreferrer"
        className={styles.headerLinkBtn}
        title="عرض الموقع"
        aria-label="عرض الموقع"
      >
        <AdminIcon name="externalLink" size={15} strokeWidth={1.9} />
        <span>عرض الموقع</span>
      </Link>

      <Link
        href="/admin/logout"
        className={`${styles.headerLinkBtn} ${styles.headerLinkBtnDanger}`}
        title="تسجيل الخروج"
        aria-label="تسجيل الخروج"
      >
        <AdminIcon name="logout" size={15} strokeWidth={1.9} />
        <span>تسجيل الخروج</span>
      </Link>
    </div>
  );
}

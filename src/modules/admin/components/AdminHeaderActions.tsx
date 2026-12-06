'use client';

import { Popup, PopupList, useAuth, useConfig } from '@payloadcms/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import type { User } from '@/payload-types';
import { filterQuickCreateForUser, type AdminIconName } from '../config/navigation';
import type { AdminNavBadges } from '../endpoints/navBadges';
import { AdminIcon } from './AdminIcon';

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
    <div className="mwheba-adm-header-actions">
      {notificationItems.length > 0 ? (
        <Popup
          buttonType="custom"
          button={
            <span
              className="mwheba-adm-notif-btn"
              aria-label={
                totalAlerts > 0 ? `الإشعارات (${totalAlerts})` : 'الإشعارات والتنبيهات'
              }
              title="الإشعارات والتنبيهات"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M13.73 21a2 2 0 0 1-3.46 0"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {totalAlerts > 0 ? (
                <span className="mwheba-adm-notif-badge">{badgeText}</span>
              ) : null}
            </span>
          }
          horizontalAlign="left"
          verticalAlign="bottom"
          caret={false}
          portalClassName="mwheba-adm-popup-portal mwheba-adm-notif-portal"
          render={({ close }) => (
            <div className="mwheba-adm-notif-panel" dir="rtl">
              <div className="mwheba-adm-notif-panel__header">الإشعارات والتنبيهات</div>
              {totalAlerts === 0 ? (
                <p className="mwheba-adm-notif-empty">لا توجد تنبيهات معلّقة حالياً.</p>
              ) : (
                <div className="mwheba-adm-notif-list">
                  {notificationItems.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={close}
                      className="mwheba-adm-notif-row"
                    >
                      <span className="mwheba-adm-notif-row__label">
                        <AdminIcon name={item.icon} size={15} />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`mwheba-adm-notif-row__count${
                          item.count > 0 ? ' mwheba-adm-notif-row__count--active' : ''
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
            <span className="mwheba-adm-btn mwheba-adm-btn--primary mwheba-adm-header-create-btn">
              + إضافة جديد
            </span>
          }
          horizontalAlign="left"
          verticalAlign="bottom"
          caret={false}
          portalClassName="mwheba-adm-popup-portal"
          render={({ close }) => (
            <PopupList.ButtonGroup textAlign="left">
              {quickItems.map((item) => (
                <PopupList.Button
                  key={item.id}
                  href={item.href}
                  onClick={close}
                  className="mwheba-adm-popup-item"
                >
                  <span className="mwheba-adm-popup-item__inner">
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
        className="mwheba-adm-header-link-btn"
        title="عرض الموقع"
        aria-label="عرض الموقع"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="15 3 21 3 21 9"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="10"
            y1="14"
            x2="21"
            y2="3"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="mwheba-adm-header-link-btn__label">عرض الموقع</span>
      </Link>

      <Link
        href="/admin/logout"
        className="mwheba-adm-header-link-btn mwheba-adm-header-link-btn--danger"
        title="تسجيل الخروج"
        aria-label="تسجيل الخروج"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="16 17 21 12 16 7"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="21"
            y1="12"
            x2="9"
            y2="12"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="mwheba-adm-header-link-btn__label">تسجيل الخروج</span>
      </Link>
    </div>
  );
}

'use client';

import { useAuth, useConfig, useNav } from '@payloadcms/ui';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState } from 'react';
import type { User } from '@/payload-types';
import {
  filterNavGroupsForUser,
  getPrimaryRoleLabelAr,
  type AdminNavGroup,
  type AdminNavItem,
} from '../config/navigation';
import type { AdminNavBadges } from '../endpoints/navBadges';
import { AdminIcon } from './AdminIcon';
import styles from '@/modules/admin/styles/adminShell.module.css';

interface AdminNavGroupsListProps {
  groups: AdminNavGroup[];
  badges: AdminNavBadges;
  pathname: string;
  onItemClick: () => void;
}

function isNavItemActive(
  item: AdminNavItem,
  pathname: string,
  currentSection: string | null
): boolean {
  const [itemPath, itemQuery] = item.href.split('?');
  if (itemQuery) {
    const expectedSection = new URLSearchParams(itemQuery).get('section');
    return (
      pathname === itemPath &&
      (currentSection === expectedSection || (!currentSection && expectedSection === 'bank'))
    );
  }
  return item.href === '/admin'
    ? pathname === '/admin'
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function AdminNavGroupsList({ groups, badges, pathname, onItemClick }: AdminNavGroupsListProps) {
  const searchParams = useSearchParams();
  const currentSection = searchParams?.get('section') ?? null;

  const collapsibleGroups = groups.filter((g) => g.id !== 'overview');
  const activeGroup = collapsibleGroups.find((group) =>
    group.items.some((item) => isNavItemActive(item, pathname, currentSection))
  );
  const activeGroupId = activeGroup?.id ?? null;

  const [openGroupId, setOpenGroupId] = useState<string | null>(
    () => activeGroupId ?? collapsibleGroups[0]?.id ?? null
  );

  useEffect(() => {
    if (activeGroupId) {
      setOpenGroupId(activeGroupId);
    }
  }, [activeGroupId]);

  return (
    <nav className={styles.navScroll}>
      {groups.map((group) => {
        const isCollapsible = group.id !== 'overview';
        const isOpen = !isCollapsible || openGroupId === group.id;

        return (
          <div key={group.id} className={styles.navGroup}>
            {isCollapsible ? (
              <button
                type="button"
                className={`${styles.navGroupToggle}${
                  isOpen ? ` ${styles.navGroupToggleOpen}` : ''
                }`}
                aria-expanded={isOpen}
                onClick={() => setOpenGroupId((prev) => (prev === group.id ? null : group.id))}
              >
                <span>{group.title}</span>
                <svg
                  className={styles.navGroupChevron}
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <polyline
                    points="6 9 12 15 18 9"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ) : (
              <p className={styles.navGroupTitle}>{group.title}</p>
            )}

            {isOpen ? (
              <ul className={styles.navList}>
                {group.items.map((item) => {
                  const isActive = isNavItemActive(item, pathname, currentSection);
                  const badgeCount = item.badgeKey ? badges[item.badgeKey] : undefined;

                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={onItemClick}
                        className={`${styles.navLink}${
                          isActive ? ` ${styles.navLinkActive}` : ''
                        }`}
                      >
                        <span className={styles.navLinkMain}>
                          <AdminIcon name={item.icon} size={16} />
                          <span>{item.label}</span>
                        </span>
                        {typeof badgeCount === 'number' && badgeCount > 0 ? (
                          <span className={styles.navBadge}>{badgeCount}</span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Custom WordPress-style Arabic RTL sidebar replacing Payload's default Nav
 * while integrating cleanly with Payload's NavContext and role-gated live badges.
 */
export function AdminNav() {
  const { user } = useAuth<User>();
  const { config } = useConfig();
  const { hydrated, navOpen, navRef, setNavOpen, shouldAnimate } = useNav();
  const pathname = usePathname() || '/admin';
  const groups = filterNavGroupsForUser(user);
  const [badges, setBadges] = useState<AdminNavBadges>({});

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

  const navClasses = [
    'nav',
    navOpen && 'nav--nav-open',
    shouldAnimate && 'nav--nav-animate',
    hydrated && 'nav--nav-hydrated',
    styles.nav,
  ]
    .filter(Boolean)
    .join(' ');

  function handleNavItemClick() {
    if (typeof window !== 'undefined' && window.innerWidth <= 1024) {
      setNavOpen(false);
    }
  }

  const displayName = user?.name?.trim() || user?.email?.split('@')[0] || 'مستخدم';
  const roleLabel = getPrimaryRoleLabelAr(user);
  const avatarLetter = displayName.charAt(0).toUpperCase();

  return (
    <aside
      ref={navRef as React.RefObject<HTMLElement>}
      className={navClasses}
      aria-label="القائمة الرئيسية للوحة الإدارة"
    >
      <div className={styles.navInner}>
        <div className={styles.navBrand}>
          <Link href="/admin" className={styles.navLogo} onClick={handleNavItemClick}>
            <span className={styles.navLogoTitle}>MWHEBA</span>
            <span className={styles.navLogoSub}>لوحة الإدارة والتشغيل</span>
          </Link>
          <button
            type="button"
            className={styles.navCloseMobile}
            onClick={() => setNavOpen(false)}
            aria-label="إغلاق القائمة"
          >
            إغلاق
          </button>
        </div>

        <Suspense fallback={<nav className={styles.navScroll} />}>
          <AdminNavGroupsList
            groups={groups}
            badges={badges}
            pathname={pathname}
            onItemClick={handleNavItemClick}
          />
        </Suspense>

        {user ? (
          <Link
            href="/admin/account"
            className={styles.navUser}
            onClick={handleNavItemClick}
          >
            <span className={styles.navUserAvatar}>{avatarLetter}</span>
            <span className={styles.navUserMeta}>
              <span className={styles.navUserName}>{displayName}</span>
              <span className={styles.navUserRole}>{roleLabel}</span>
            </span>
          </Link>
        ) : null}
      </div>
    </aside>
  );
}

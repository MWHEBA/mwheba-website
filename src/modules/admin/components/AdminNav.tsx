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
    <nav className="mwheba-adm-nav__scroll">
      {groups.map((group) => {
        const isCollapsible = group.id !== 'overview';
        const isOpen = !isCollapsible || openGroupId === group.id;

        return (
          <div key={group.id} className="mwheba-adm-nav__group">
            {isCollapsible ? (
              <button
                type="button"
                className={`mwheba-adm-nav__group-toggle${
                  isOpen ? ' mwheba-adm-nav__group-toggle--open' : ''
                }`}
                aria-expanded={isOpen}
                onClick={() => setOpenGroupId((prev) => (prev === group.id ? null : group.id))}
              >
                <span>{group.title}</span>
                <svg
                  className="mwheba-adm-nav__group-chevron"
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
              <p className="mwheba-adm-nav__group-title">{group.title}</p>
            )}

            {isOpen ? (
              <ul className="mwheba-adm-nav__list">
                {group.items.map((item) => {
                  const isActive = isNavItemActive(item, pathname, currentSection);
                  const badgeCount = item.badgeKey ? badges[item.badgeKey] : undefined;

                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={onItemClick}
                        className={`mwheba-adm-nav__link${
                          isActive ? ' mwheba-adm-nav__link--active' : ''
                        }`}
                      >
                        <span className="mwheba-adm-nav__link-main">
                          <AdminIcon name={item.icon} size={16} />
                          <span>{item.label}</span>
                        </span>
                        {typeof badgeCount === 'number' && badgeCount > 0 ? (
                          <span className="mwheba-adm-nav__badge">{badgeCount}</span>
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
    'mwheba-adm-nav',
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
      <div className="mwheba-adm-nav__inner">
        <div className="mwheba-adm-nav__brand">
          <Link href="/admin" className="mwheba-adm-nav__logo" onClick={handleNavItemClick}>
            <span className="mwheba-adm-nav__logo-title">MWHEBA</span>
            <span className="mwheba-adm-nav__logo-sub">لوحة الإدارة والتشغيل</span>
          </Link>
          <button
            type="button"
            className="mwheba-adm-nav__close-mobile"
            onClick={() => setNavOpen(false)}
            aria-label="إغلاق القائمة"
          >
            إغلاق
          </button>
        </div>

        <Suspense fallback={<nav className="mwheba-adm-nav__scroll" />}>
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
            className="mwheba-adm-nav__user"
            onClick={handleNavItemClick}
          >
            <span className="mwheba-adm-nav__user-avatar">{avatarLetter}</span>
            <span className="mwheba-adm-nav__user-meta">
              <span className="mwheba-adm-nav__user-name">{displayName}</span>
              <span className="mwheba-adm-nav__user-role">{roleLabel}</span>
            </span>
          </Link>
        ) : null}
      </div>
    </aside>
  );
}

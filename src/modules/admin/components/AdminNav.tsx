'use client';

import { useAuth, useConfig, useNav } from '@payloadcms/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import type { User } from '@/payload-types';
import { filterNavGroupsForUser } from '../config/navigation';
import type { AdminNavBadges } from '../endpoints/navBadges';
import { AdminIcon } from './AdminIcon';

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

  return (
    <aside
      ref={navRef as React.RefObject<HTMLElement>}
      className={navClasses}
      aria-label="القائمة الرئيسية للوحة الإدارة"
    >
      <div className="mwheba-adm-nav__inner nav__scroll">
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

        <nav className="mwheba-adm-nav__scroll">
          {groups.map((group) => (
            <div key={group.id}>
              <p className="mwheba-adm-nav__group-title">{group.title}</p>
              <ul className="mwheba-adm-nav__list">
                {group.items.map((item) => {
                  const isActive =
                    item.href === '/admin'
                      ? pathname === '/admin'
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  const badgeCount = item.badgeKey ? badges[item.badgeKey] : undefined;

                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={handleNavItemClick}
                        className={`mwheba-adm-nav__link${isActive ? ' mwheba-adm-nav__link--active' : ''}`}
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
            </div>
          ))}
        </nav>

        <div className="mwheba-adm-nav__footer">
          <Link href="/ar" className="mwheba-adm-nav__storefront-link" target="_blank" rel="noreferrer">
            <span>عرض الموقع</span>
          </Link>
          <Link href="/admin/logout" className="mwheba-adm-nav__storefront-link">
            <span>تسجيل الخروج</span>
          </Link>
        </div>
      </div>
    </aside>
  );
}

'use client';

import { useAuth } from '@payloadcms/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';
import type { User } from '@/payload-types';
import { filterNavGroupsForUser } from '../config/navigation';
import { AdminIcon } from './AdminIcon';

/**
 * Custom WordPress-style Arabic RTL sidebar replacing Payload's default Nav.
 */
export function AdminNav() {
  const { user } = useAuth<User>();
  const pathname = usePathname() || '/admin';
  const groups = filterNavGroupsForUser(user);

  return (
    <aside className="mwheba-adm-nav" aria-label="القائمة الرئيسية للوحة الإدارة">
      <div className="mwheba-adm-nav__brand">
        <Link href="/admin" className="mwheba-adm-nav__logo">
          <span className="mwheba-adm-nav__logo-title">MWHEBA</span>
          <span className="mwheba-adm-nav__logo-sub">لوحة الإدارة والتشغيل</span>
        </Link>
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

                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className={`mwheba-adm-nav__link${isActive ? ' mwheba-adm-nav__link--active' : ''}`}
                    >
                      <span className="mwheba-adm-nav__link-main">
                        <AdminIcon name={item.icon} size={16} />
                        <span>{item.label}</span>
                      </span>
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
    </aside>
  );
}

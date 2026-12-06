'use client';

import { useAuth } from '@payloadcms/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState, type FormEvent } from 'react';
import { hasRole } from '@/modules/identity/access/roles';
import type { User } from '@/payload-types';
import {
  CAN_READ_ORDERS_ROLES,
  filterQuickCreateForUser,
  getPrimaryRoleLabelAr,
} from '../config/navigation';
import { AdminIcon } from './AdminIcon';

/**
 * Global Arabic RTL top bar rendered above admin views with role-gated order search,
 * "+ إضافة جديد" menu, and current user badge.
 */
export function AdminHeader() {
  const { user } = useAuth<User>();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;

  const canSearchOrders = hasRole(user, CAN_READ_ORDERS_ROLES);
  const quickItems = filterQuickCreateForUser(user);
  const displayName = user.name?.trim() || user.email?.split('@')[0] || 'مستخدم';
  const roleLabel = getPrimaryRoleLabelAr(user);
  const avatarLetter = displayName.charAt(0).toUpperCase();

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    if (!canSearchOrders) return;
    const q = searchTerm.trim();
    if (!q) return;
    router.push(`/admin/ops-orders?search=${encodeURIComponent(q)}`);
  }

  return (
    <header className="mwheba-adm-header">
      {canSearchOrders ? (
        <form className="mwheba-adm-header__search-wrap" onSubmit={handleSearch}>
          <span className="mwheba-adm-header__search-icon" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
          </span>
          <input
            type="search"
            className="mwheba-adm-header__search-input"
            placeholder="البحث في الطلبات..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="البحث في الطلبات"
          />
        </form>
      ) : null}

      <div className="mwheba-adm-header__actions">
        {quickItems.length > 0 ? (
          <div className="mwheba-adm-dropdown">
            <button
              type="button"
              className="mwheba-adm-btn mwheba-adm-btn--primary"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
            >
              <span>+ إضافة جديد</span>
            </button>
            {menuOpen ? (
              <div className="mwheba-adm-dropdown__menu" role="menu">
                {quickItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="mwheba-adm-dropdown__item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <AdminIcon name={item.icon} size={15} />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <Link href="/admin/account" className="mwheba-adm-user-pill">
          <span className="mwheba-adm-user-pill__avatar">{avatarLetter}</span>
          <span className="mwheba-adm-user-pill__meta">
            <span className="mwheba-adm-user-pill__name">{displayName}</span>
            <span className="mwheba-adm-user-pill__role">{roleLabel}</span>
          </span>
        </Link>
      </div>
    </header>
  );
}

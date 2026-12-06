'use client';

import { useRouter } from 'next/navigation';
import React, { useState, type FormEvent } from 'react';
import { normalizeCustomerUsername, validCustomerUsername } from '@/modules/identity/logic/accountPaths';
import { AdminIcon } from '../AdminIcon';
import { AdminPageHeader, SectionCard, StatusBadge } from '../ui';

const ROLE_LABELS_AR: Record<string, string> = {
  super_admin: 'مدير النظام',
  operations: 'إدارة التشغيل',
  finance: 'الإدارة المالية',
  catalog_manager: 'إدارة الكتالوج',
  marketer: 'التسويق والمحتوى',
  creative_director: 'الإدارة الإبداعية',
  customer: 'عميل',
};

export interface AdminAccountUser {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  roles: string[];
}

export function AdminAccountClient({
  initialUser,
  primaryRoleLabel,
}: {
  initialUser: AdminAccountUser;
  primaryRoleLabel: string;
}) {
  const router = useRouter();

  const [name, setName] = useState(initialUser.name ?? '');
  const [username, setUsername] = useState(initialUser.username ?? '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileBusy) return;

    const normalizedUsername = normalizeCustomerUsername(username);
    if (normalizedUsername && !validCustomerUsername(normalizedUsername)) {
      setProfileStatus({
        type: 'error',
        text: 'اسم المستخدم يجب أن يكون من 3 إلى 50 حرفًا (حروف إنجليزية، أرقام، نقطة، شرطة سفلية، أو شرطة فقط).',
      });
      return;
    }

    setProfileBusy(true);
    setProfileStatus(null);
    try {
      const response = await fetch(`/api/users/${initialUser.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          username: normalizedUsername || null,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        const message =
          Array.isArray(result?.errors) && result.errors[0]?.message
            ? String(result.errors[0].message)
            : 'تعذّر حفظ بيانات الحساب. تحقّق من عدم تكرار اسم المستخدم.';
        setProfileStatus({ type: 'error', text: message });
        return;
      }

      if (result?.doc) {
        setUsername(result.doc.username ?? '');
        setName(result.doc.name ?? '');
      }
      setProfileStatus({ type: 'success', text: 'تم حفظ بيانات الحساب بنجاح.' });
      router.refresh();
    } catch {
      setProfileStatus({ type: 'error', text: 'حدث خطأ أثناء الاتصال بالخادم.' });
    } finally {
      setProfileBusy(false);
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwordBusy) return;

    if (password.length < 8 || password.length > 128) {
      setPasswordStatus({ type: 'error', text: 'كلمة المرور يجب أن تكون بين 8 و128 حرفًا.' });
      return;
    }
    if (password !== confirmPassword) {
      setPasswordStatus({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }

    setPasswordBusy(true);
    setPasswordStatus(null);
    try {
      const response = await fetch(`/api/users/${initialUser.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        setPasswordStatus({ type: 'error', text: 'تعذّر تحديث كلمة المرور. حاول مرة أخرى.' });
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setPasswordStatus({ type: 'success', text: 'تم تحديث كلمة المرور بنجاح.' });
    } catch {
      setPasswordStatus({ type: 'error', text: 'حدث خطأ أثناء الاتصال بالخادم.' });
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <div className="mwheba-adm-page">
      <AdminPageHeader
        title="حسابي"
        subtitle="إدارة بيانات الحساب، اسم المستخدم، وكلمة المرور"
        rightSlot={<StatusBadge label={primaryRoleLabel} tone="info" />}
      />

      <div className="mwheba-adm-account-grid">
        <SectionCard
          title="بيانات الحساب"
          subtitle="يمكنك تسجيل الدخول بالبريد الإلكتروني أو باسم المستخدم"
          icon={<AdminIcon name="users" size={18} />}
        >
          <form className="mwheba-adm-form" onSubmit={handleProfileSubmit}>
            {profileStatus ? (
              <div
                className={
                  profileStatus.type === 'success' ? 'mwheba-adm-alert-success' : 'mwheba-adm-alert-error'
                }
                role="status"
              >
                {profileStatus.text}
              </div>
            ) : null}

            <div className="mwheba-adm-field">
              <label className="mwheba-adm-field__label" htmlFor="adm-account-email">
                البريد الإلكتروني
              </label>
              <input
                id="adm-account-email"
                className="mwheba-adm-input"
                type="email"
                value={initialUser.email}
                dir="ltr"
                readOnly
              />
            </div>

            <div className="mwheba-adm-field">
              <label className="mwheba-adm-field__label" htmlFor="adm-account-username">
                اسم المستخدم (Username)
              </label>
              <input
                id="adm-account-username"
                className="mwheba-adm-input"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={50}
                dir="ltr"
                placeholder="admin"
              />
              <span className="mwheba-adm-field__hint">
                3 إلى 50 حرفًا: حروف إنجليزية، أرقام، نقطة (.)، شرطة سفلية (_)، أو شرطة (-)
              </span>
            </div>

            <div className="mwheba-adm-field">
              <label className="mwheba-adm-field__label" htmlFor="adm-account-name">
                الاسم
              </label>
              <input
                id="adm-account-name"
                className="mwheba-adm-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
              />
            </div>

            <div className="mwheba-adm-field">
              <span className="mwheba-adm-field__label">الصلاحيات</span>
              <div className="mwheba-adm-badge-row">
                {initialUser.roles.map((role) => (
                  <StatusBadge key={role} label={ROLE_LABELS_AR[role] ?? role} tone="neutral" />
                ))}
              </div>
            </div>

            <div>
              <button
                type="submit"
                className="mwheba-adm-btn mwheba-adm-btn--primary"
                disabled={profileBusy}
              >
                {profileBusy ? 'جارٍ الحفظ…' : 'حفظ البيانات'}
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          title="تغيير كلمة المرور"
          subtitle="اختر كلمة مرور قوية لا تقل عن 8 أحرف"
          icon={<AdminIcon name="users" size={18} />}
        >
          <form className="mwheba-adm-form" onSubmit={handlePasswordSubmit}>
            {passwordStatus ? (
              <div
                className={
                  passwordStatus.type === 'success' ? 'mwheba-adm-alert-success' : 'mwheba-adm-alert-error'
                }
                role="status"
              >
                {passwordStatus.text}
              </div>
            ) : null}

            <div className="mwheba-adm-field">
              <label className="mwheba-adm-field__label" htmlFor="adm-new-password">
                كلمة المرور الجديدة
              </label>
              <input
                id="adm-new-password"
                className="mwheba-adm-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                dir="ltr"
                autoComplete="new-password"
                required
              />
            </div>

            <div className="mwheba-adm-field">
              <label className="mwheba-adm-field__label" htmlFor="adm-confirm-password">
                تأكيد كلمة المرور
              </label>
              <input
                id="adm-confirm-password"
                className="mwheba-adm-input"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                dir="ltr"
                autoComplete="new-password"
                required
              />
            </div>

            <div>
              <button
                type="submit"
                className="mwheba-adm-btn mwheba-adm-btn--secondary"
                disabled={passwordBusy}
              >
                {passwordBusy ? 'جارٍ التحديث…' : 'تحديث كلمة المرور'}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}

import React from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getPayload } from 'payload';
import configPromise from '@/payload.config';
import { isValidLocale } from '@/shared/lib/i18n';
import { hasRole } from '@/modules/identity/access/roles';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import { FinanceVerificationPanel, type BankTransferItem } from '@/modules/payments/ui/FinanceVerificationPanel';
import styles from '../../portal.module.css';

export const dynamic = 'force-dynamic';

interface FinancePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: FinancePageProps): Promise<Metadata> {
  const { locale } = await params;
  const isArabic = locale === 'ar';
  const profile = await getMerchantProfile();
  const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;
  return {
    title: isArabic ? `لوحة المراجعة والمطابقة المالية | ${brandName}` : `Finance Verification Portal | ${brandName}`,
    robots: { index: false, follow: false },
  };
}

export default async function FinanceVerificationPage({ params }: FinancePageProps) {
  const { locale } = await params;
  if (!isValidLocale(locale)) notFound();

  const isArabic = locale === 'ar';
  const payload = await getPayload({ config: configPromise });

  let user: any = null;
  try {
    const auth = await payload.auth({ headers: await headers() });
    user = auth?.user ?? null;
  } catch {
    user = null;
  }

  // 1. Unauthenticated Gate
  if (!user) {
    return (
      <div className={`container ${styles.gateWrap}`}>
        <div className={styles.gateCard}>
          <h2 className={styles.gateTitle}>
            {isArabic ? 'تسجيل دخول الإدارة المالية' : 'Finance Sign-In Required'}
          </h2>
          <p className={styles.gateDesc}>
            {isArabic
              ? 'يرجى تسجيل الدخول بحساب مصرح له (Finance أو Super Admin) للوصول إلى لوحة مراجعة ومطابقة التحويلات البنكية.'
              : 'Please sign in with authorized credentials (Finance or Super Admin) to access bank transfer verification.'}
          </p>
          <Link
            href={`/${locale}/account`}
            className={`btn-primary ${styles.gateBtn}`}
          >
            {isArabic ? 'تسجيل الدخول ←' : 'Sign In →'}
          </Link>
        </div>
      </div>
    );
  }

  // 2. Strict RBAC Gate: finance or super_admin ONLY
  if (!hasRole(user, ['super_admin', 'finance'])) {
    return (
      <div className={`container ${styles.gateWrap}`}>
        <div className={styles.forbiddenCard}>
          <div className={styles.forbiddenIcon}>⚠</div>
          <h2 className={styles.forbiddenTitle}>
            {isArabic ? '403 - غير مصرح لك بالوصول' : '403 - Access Forbidden'}
          </h2>
          <p className={styles.forbiddenDesc}>
            {isArabic
              ? 'هذه اللوحة مخصصة حصريًا لمسؤولي الإدارة المالية لمطابقة إشعارات الإيداع البنكي مع الحسابات الرسمية.'
              : 'This portal is restricted exclusively to authorized finance officers for bank reconciliation.'}
          </p>
        </div>
      </div>
    );
  }

  // 3. Authorized -> Fetch bank transfers with linked order details
  const transfersDoc = await payload.find({
    collection: 'bank-transfers',
    sort: '-createdAt',
    limit: 100,
    depth: 1,
  });

  const transfers: BankTransferItem[] = (transfersDoc.docs as any[]).map((doc) => {
    const linkedOrder = typeof doc.order === 'object' && doc.order !== null ? doc.order : null;
    const orderId = linkedOrder?.id || doc.order;
    const orderTotal = Number(linkedOrder?.total || linkedOrder?.amount || doc.claimedAmount || 0);

    return {
      id: doc.id,
      orderId,
      orderNumber: linkedOrder?.orderNumber || `#${orderId}`,
      orderTotal,
      claimedAmount: Number(doc.claimedAmount || 0),
      confirmedAmount: doc.confirmedAmount ? Number(doc.confirmedAmount) : undefined,
      bankReferenceCode: doc.bankReferenceCode,
      internalReconciliationCode: doc.internalReconciliationCode,
      receiptStorageKey: doc.receiptStorageKey,
      receiptFileId: typeof doc.receiptFile === 'object' && doc.receiptFile !== null ? doc.receiptFile.id : doc.receiptFile,
      status: doc.status,
      rejectionReason: doc.rejectionReason,
      submittedAt: doc.createdAt,
    };
  });

  return (
    <div className={`container ${styles.financeWrap}`}>
      <FinanceVerificationPanel
        transfers={transfers}
        locale={locale as 'ar' | 'en'}
      />
    </div>
  );
}
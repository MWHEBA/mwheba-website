import React, { type ReactNode } from 'react';
import { ThemeLayout } from '@/themes/active';
import { isValidLocale } from '@/shared/lib/i18n';
import { notFound } from 'next/navigation';

export default async function StorefrontLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isValidLocale(locale)) {
    notFound();
  }

  return <ThemeLayout locale={locale}>{children}</ThemeLayout>;
}

import React, { type ReactNode } from 'react';
import { Header } from '@/shared/ui/layout/Header';
import { Footer } from '@/shared/ui/layout/Footer';
import { CartDrawer } from '@/modules/cart-checkout/ui/CartDrawer';
import { ScrollRevealProvider, SmoothScrollProvider } from '@/shared/ui/studio';
import type { PublicMerchantProfile } from '@/shared/types/merchantProfile';
import './theme.css';

export function ThemeLayout({
  children,
  locale,
  profile,
}: {
  children: ReactNode;
  locale: 'ar' | 'en';
  profile?: PublicMerchantProfile;
}) {
  return (
    <div className="theme-mwheba">
      <SmoothScrollProvider>
        <ScrollRevealProvider>
          <Header locale={locale} profile={profile} />
          <main className="site-main">{children}</main>
          <Footer locale={locale} profile={profile} />
          <CartDrawer locale={locale} />
        </ScrollRevealProvider>
      </SmoothScrollProvider>
    </div>
  );
}

export { Header as ThemeHeader } from '@/shared/ui/layout/Header';
export { Footer as ThemeFooter } from '@/shared/ui/layout/Footer';

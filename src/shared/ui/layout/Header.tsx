import Link from 'next/link';
import { LocaleSwitchLink } from './LocaleSwitchLink';
import { MobileDrawer } from './MobileDrawer';
import { StickyHeaderWrapper } from './StickyHeaderWrapper';
import { CartButton } from '@/modules/cart-checkout/ui/CartButton';
import { getBilingualNavigation } from '@/modules/content/ui/Navigation';
import { PhoneIcon, MapPinIcon, WhatsAppIcon, ArrowUpRightIcon, UsersIcon } from '@/shared/ui/icons';
import type { PublicMerchantProfile } from '@/shared/types/merchantProfile';
import styles from '@/modules/identity/ui/account.module.css';

interface HeaderProps {
  locale: string;
  profile?: PublicMerchantProfile;
}

export async function Header({ locale, profile }: HeaderProps) {
  const isArabic = locale === 'ar';
  const configured = Boolean(profile?.isConfigured);
  const brandName = configured
    ? (isArabic ? profile!.storeNameAr : profile!.storeNameEn)
    : (isArabic ? 'وكالة موهبة' : 'MWHEBA Agency');
  const brandWordmark = configured
    ? (isArabic ? profile!.storeNameAr : profile!.storeNameEn)
    : 'MWHEBA';
  const logoSrc = configured && profile?.logoUrl ? profile.logoUrl : '/brand/icon-192.png';
  const addressText = configured
    ? ((isArabic ? profile?.addressAr : profile?.addressEn) || (isArabic ? 'القاهرة، مصر' : 'Cairo, Egypt'))
    : (isArabic ? 'ميامي، الإسكندرية، مصر' : 'Alexandria, Egypt');
  const phoneDisplay = configured && profile?.supportPhone ? profile.supportPhone : '01010944010';
  const phoneDigits = phoneDisplay.replace(/\D/g, '');
  const telHref = phoneDisplay.startsWith('+')
    ? `tel:${phoneDisplay.replace(/\s+/g, '')}`
    : phoneDigits.startsWith('0') && phoneDigits.length === 11
      ? `tel:+2${phoneDigits}`
      : `tel:${phoneDigits}`;
  const waRaw = (configured && (profile?.whatsappNumber || profile?.supportPhone)) || '01010944010';
  const waDigitsRaw = waRaw.replace(/\D/g, '');
  const waDigits = waDigitsRaw.startsWith('0') && waDigitsRaw.length === 11 ? `2${waDigitsRaw}` : waDigitsRaw;

  const { headerMenu: navItems } = await getBilingualNavigation(locale);

  const otherLocaleHref = isArabic ? '/en' : '/ar';
  const otherLocaleLabel = isArabic ? 'English' : 'العربية';
  const homeHref = isArabic ? '/ar' : '/en';
  const accountLink = { href: `/${locale}/account`, label: isArabic ? 'حسابي' : 'My account' };
  const mobileItems = navItems.some((item) => item.href === accountLink.href) ? navItems : [...navItems, accountLink];

  return (
    <>
      {/* 1. Visually-hidden accessible contact bar (Preserves verified SEO coordinates & test contract) */}
      <div
        className="header-top-bar visually-hidden"
        role="complementary"
        aria-label={isArabic ? 'معلومات الاتصال السريع' : 'Quick Contact Bar'}
      >
        <div className="header-top-bar-inner">
          <div>
            <span>
              <MapPinIcon size={14} />
              <span>{addressText}</span>
            </span>
            <span>
              <span>{isArabic ? 'الأحد – الخميس | 10:00 ص – 6:00 م' : 'Sun – Thu | 10:00 AM – 6:00 PM'}</span>
            </span>
          </div>
          <div>
            <a href={telHref} className="header-top-contact-item">
              <PhoneIcon size={14} />
              <span dir="ltr">{phoneDisplay}</span>
            </a>
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="header-top-contact-item"
            >
              <WhatsAppIcon size={14} />
              <span>{configured ? (isArabic ? `واتساب ${brandName}` : 'WhatsApp') : (isArabic ? 'واتساب موهبة' : 'WhatsApp')}</span>
            </a>
          </div>
        </div>
      </div>

      {/* 2. Interactive Sticky Pill Navbar (Finzo-inspired dynamic transition from static to floating sticky pill) */}
      <StickyHeaderWrapper>
        <div className="header-container">
          <div className="topbar">
            {/* Brand Link */}
            <Link href={homeHref} className="brand" aria-label={brandName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc}
                alt={isArabic ? `شعار ${brandName}` : `${brandName} logo`}
                className="brand-mark"
                width={38}
                height={38}
              />
              <span>{brandWordmark}</span>
              <span className="brand-dot">.</span>
            </Link>

            {/* Desktop Navlinks with hover accent */}
            <nav className="navlinks" aria-label={isArabic ? 'القائمة الرئيسية' : 'Main navigation'}>
              <Link href={isArabic ? '/ar/services' : '/en/services'}>
                {isArabic ? 'الخدمات' : 'Services'}
              </Link>
              <Link href={isArabic ? '/ar/store' : '/en/store'}>
                {isArabic ? 'هدايا الشركات' : 'Corporate Gifts'}
              </Link>
              <Link href={isArabic ? '/ar/about' : '/en/about'}>
                {configured ? (isArabic ? 'من نحن' : 'About') : (isArabic ? 'عن موهبة' : 'About')}
              </Link>
              <a href="#process">
                {isArabic ? 'كيف نعمل' : 'How It Works'}
              </a>
              <Link href={isArabic ? '/ar/contact' : '/en/contact'}>
                {isArabic ? 'تواصل معنا' : 'Contact'}
              </Link>
            </nav>

            {/* Right Actions: Lang Switch, Cart Button, Dark CTA, and Mobile Menu */}
            <div className="navright">
              <LocaleSwitchLink
                href={otherLocaleHref}
                className="small-btn"
                aria-label={isArabic ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
              >
                {otherLocaleLabel}
              </LocaleSwitchLink>

              <CartButton locale={locale} />

              <Link href={accountLink.href} className={`small-btn ${styles.headerAccount}`} aria-label={accountLink.label} prefetch={false}>
                <UsersIcon size={16} aria-hidden="true" />
              </Link>

              <Link
                href={isArabic ? '/ar/contact' : '/en/contact'}
                className="dark-btn quote magnetic"
              >
                <span>{isArabic ? 'ابدأ مشروعك' : 'Start a Project'}</span>
                <ArrowUpRightIcon size={14} />
              </Link>

              <MobileDrawer
                locale={locale}
                items={mobileItems}
                otherLocaleHref={otherLocaleHref}
                otherLocaleLabel={otherLocaleLabel}
                profile={profile}
              />
            </div>
          </div>
        </div>
      </StickyHeaderWrapper>
    </>
  );
}

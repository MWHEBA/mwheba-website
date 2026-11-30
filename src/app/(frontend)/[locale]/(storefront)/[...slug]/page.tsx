import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { draftMode, headers } from 'next/headers';
import { isValidLocale, type Locale } from '@/shared/lib/i18n';
import { getPayloadClient } from '@/lib/payload';
import { hasRole } from '@/modules/identity/access/roles';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import { CmsPageView } from '@/themes/active';

interface DynamicPageProps {
  params: Promise<{
    locale: string;
    slug: string[];
  }>;
}

export async function generateMetadata({ params }: DynamicPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isValidLocale(locale)) return {};

  const pageSlug = slug.join('/');
  const payload = await getPayloadClient();

  try {
    const res = await payload.find({
      collection: 'pages',
      where: {
        and: [
          { slug: { equals: pageSlug } },
          { _status: { equals: 'published' } },
        ],
      },
      locale: locale as Locale,
      limit: 1,
    });

    const page = res.docs?.[0];
    if (!page) return {};

    const metaTitle = page.meta?.title || page.title;
    const metaDesc = page.meta?.description || '';
    const profile = await getMerchantProfile();
    const brandName = locale === 'ar' ? profile.storeNameAr : profile.storeNameEn;

    return {
      title: `${metaTitle} | ${brandName}`,
      description: metaDesc,
      robots: page.meta?.noIndex ? { index: false, follow: false } : undefined,
    };
  } catch {
    return {};
  }
}

export default async function DynamicCmsPage({ params }: DynamicPageProps) {
  const { locale, slug } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const pageSlug = slug.join('/');
  const { isEnabled: isDraftModeCookieActive } = await draftMode();
  const payload = await getPayloadClient();

  let isAuthorizedEditor = false;
  if (isDraftModeCookieActive) {
    try {
      const reqHeaders = await headers();
      const { user } = await payload.auth({ headers: reqHeaders });
      if (user && hasRole(user, ['super_admin', 'marketer'])) {
        isAuthorizedEditor = true;
      }
    } catch {
      isAuthorizedEditor = false;
    }
  }

  const shouldServeDraft = isDraftModeCookieActive && isAuthorizedEditor;

  const whereCondition: any = shouldServeDraft
    ? { slug: { equals: pageSlug } }
    : {
        and: [
          { slug: { equals: pageSlug } },
          { _status: { equals: 'published' } },
        ],
      };

  let page: any = null;
  try {
    const res = await payload.find({
      collection: 'pages',
      where: whereCondition,
      locale: locale as Locale,
      draft: shouldServeDraft,
      limit: 1,
    });
    page = res.docs?.[0] || null;
  } catch (error) {
    console.error('Error fetching CMS page:', error);
  }

  if (!page) {
    notFound();
  }

  return (
    <CmsPageView
      locale={locale}
      pageSlug={pageSlug}
      shouldServeDraft={shouldServeDraft}
      blocks={page.layout}
    />
  );
}

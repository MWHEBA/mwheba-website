import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { draftMode, headers } from 'next/headers';
import { isValidLocale, type Locale } from '@/shared/lib/i18n';
import { safeJsonLdReplacer } from '@/shared/lib/safeJsonLd';
import { generateArticleSchema, generateBreadcrumbSchema } from '@/shared/lib/schemaGenerator';
import { getPayloadClient } from '@/lib/payload';
import { hasRole } from '@/modules/identity/access/roles';
import { getMerchantProfile } from '@/modules/identity/services/merchantProfile';
import { BlogPostView, type BlogPostDetailData } from '@/themes/active';

interface BlogPostDetailPageProps {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
}

export async function generateMetadata({ params }: BlogPostDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const payload = await getPayloadClient();

  try {
    const res = await payload.find({
      collection: 'blog-posts',
      where: {
        and: [
          { slug: { equals: slug } },
          { _status: { equals: 'published' } },
        ],
      },
      locale: locale as Locale,
      limit: 1,
    });

    if (res.docs?.[0]) {
      const doc = res.docs[0];
      const profile = await getMerchantProfile();
      const brandName = isArabic ? profile.storeNameAr : profile.storeNameEn;
      const title = doc.meta?.title || `${doc.title} | ${brandName}`;
      const description = doc.meta?.description || doc.excerpt || '';

      return {
        title,
        description,
        openGraph: {
          title,
          description,
          type: 'article',
          locale: isArabic ? 'ar_EG' : 'en_US',
        },
      };
    }
  } catch {
    // ignore
  }

  return {};
}

export default async function BlogPostDetailPage({ params }: BlogPostDetailPageProps) {
  const { locale, slug } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const isArabic = locale === 'ar';
  const { isEnabled: isDraftModeCookieActive } = await draftMode();
  const payload = await getPayloadClient();

  // Defense-in-depth: Re-verify editor session on draft render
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
    ? { slug: { equals: slug } }
    : {
        and: [
          { slug: { equals: slug } },
          { _status: { equals: 'published' } },
        ],
      };

  let post: (BlogPostDetailData & { coverImage?: string }) | null = null;

  try {
    const res = await payload.find({
      collection: 'blog-posts',
      where: whereCondition,
      locale: locale as Locale,
      draft: shouldServeDraft,
      limit: 1,
    });

    if (res.docs && res.docs.length > 0) {
      const doc = res.docs[0] as any;
      post = {
        id: doc.id,
        title: doc.title,
        slug: doc.slug,
        author: doc.author || (isArabic ? 'فريق موهبة التحريري' : 'MWHEBA Editorial Team'),
        publishedAt: doc.publishedAt,
        category: doc.category || 'branding',
        categoryLabel:
          doc.category === 'branding'
            ? isArabic ? 'الهوية البصرية والعلامة التجارية' : 'Branding & Identity'
            : doc.category === 'marketing'
            ? isArabic ? 'التسويق الرقمي واستراتيجيات النمو' : 'Digital Marketing'
            : doc.category === 'merchandise'
            ? isArabic ? 'الهدايا المؤسسية والطباعة' : 'Corporate Gifts & Print'
            : isArabic ? 'الإنتاج الإعلامي والمرئي' : 'Media & Creative Production',
        readingTimeMinutes: doc.readingTimeMinutes || 4,
        excerpt: doc.excerpt,
        coverImageUrl: doc.coverImageUrl || doc.coverImage?.url || '',
        coverImageAlt: doc.coverImageAlt || doc.title,
        content: doc.content,
        tags: doc.tags?.map((t: any) => t.tag) || [],
      };
    }
  } catch (error) {
    console.error('Error fetching blog post:', error);
  }

  if (!post) {
    notFound();
  }

  const articleSchema = generateArticleSchema(
    {
      title: post.title,
      description: post.excerpt ?? undefined,
      slug: post.slug,
      publishedAt: post.publishedAt ?? undefined,
      authorName: post.author,
      imageUrl: post.coverImage,
    },
    locale as 'ar' | 'en',
  );

  const breadcrumbsSchema = generateBreadcrumbSchema([
    { name: isArabic ? 'الرئيسية' : 'Home', url: `/${locale}` },
    { name: isArabic ? 'المدونة المعرفية' : 'Knowledge Blog', url: `/${locale}/blog` },
    { name: post.title, url: `/${locale}/blog/${post.slug}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        id="article-jsonld"
        dangerouslySetInnerHTML={{ __html: safeJsonLdReplacer(articleSchema) }}
      />
      <script
        type="application/ld+json"
        id="article-breadcrumbs-jsonld"
        dangerouslySetInnerHTML={{ __html: safeJsonLdReplacer(breadcrumbsSchema) }}
      />
      <BlogPostView
        locale={locale}
        slug={slug}
        post={post}
        shouldServeDraft={shouldServeDraft}
      />
    </>
  );
}

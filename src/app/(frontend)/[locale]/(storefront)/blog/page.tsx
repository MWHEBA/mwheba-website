import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isValidLocale, type Locale } from '@/shared/lib/i18n';
import { getPayloadClient } from '@/lib/payload';
import type { BlogPostItem } from '@/modules/content/ui/BlogListingView';
import { BlogListView } from '@/themes/active';

interface BlogPageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({ params }: BlogPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isValidLocale(locale)) return {};

  const isArabic = locale === 'ar';
  const title = isArabic
    ? 'المدونة والرؤى التسويقية | وكالة موهبة'
    : 'Agency Insights & Blog | MWHEBA Agency';
  const description = isArabic
    ? 'مقالات متخصصة وتحليلات استراتيجية في بناء الهوية المؤسسية، التسويق الرقمي، الهدايا الدعائية، والإنتاج المرئي في مصر والشرق الأوسط.'
    : 'Strategic insights, corporate branding trends, marketing ROI analyses, and creative production thought leadership from MWHEBA Agency.';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: isArabic ? 'ar_EG' : 'en_US',
    },
  };
}

export default async function BlogPage({ params }: BlogPageProps) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }

  const isArabic = locale === 'ar';
  const payload = await getPayloadClient();

  let posts: BlogPostItem[] = [];

  try {
    const res = await payload.find({
      collection: 'blog-posts',
      where: {
        _status: { equals: 'published' },
      },
      locale: locale as Locale,
      sort: '-createdAt',
      limit: 50,
    });

    if (res.docs && res.docs.length > 0) {
      posts = res.docs.map((doc: any) => ({
        id: doc.id,
        slug: doc.slug,
        title: doc.title,
        author: doc.author || (isArabic ? 'فريق موهبة التحريري' : 'MWHEBA Editorial Team'),
        publishedAt: doc.publishedAt,
        category: doc.category || 'branding',
        readingTimeMinutes: doc.readingTimeMinutes || 4,
        excerpt: doc.excerpt,
        coverImageUrl: doc.coverImageUrl || doc.coverImage?.url || '',
        coverImageAlt: doc.coverImageAlt || doc.title,
        tags: doc.tags?.map((t: any) => ({ tag: t.tag })) || [],
      }));
    }
  } catch (error) {
    console.error('Error querying blog posts:', error);
  }

  return <BlogListView locale={locale} posts={posts} />;
}

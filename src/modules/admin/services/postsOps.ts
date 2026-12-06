import type { Payload, Where } from 'payload';
import { hasRole } from '@/modules/identity/access/roles';
import type { BadgeTone } from '../components/ui/StatusBadge';
import { CAN_READ_POSTS_ROLES } from '../config/navigation';

export type PostPublishState = 'published' | 'published_with_draft' | 'draft';

export interface PostOpsRow {
  id: number | string;
  title: string;
  slug: string;
  author: string;
  category: string;
  publishState: PostPublishState;
  hasPublishedVersion: boolean;
  readingTimeMinutes: number;
  updatedAt: string;
}

export interface PostsOpsPageResult {
  forbidden: boolean;
  unavailable?: boolean;
  docs: PostOpsRow[];
  page: number;
  totalPages: number;
  totalDocs: number;
  filters: {
    search: string;
    category: string;
    status: string;
  };
}

export const BLOG_CATEGORY_LABELS_AR: Record<string, string> = {
  branding: 'الهوية البصرية والعلامة التجارية',
  marketing: 'التسويق الرقمي واستراتيجيات النمو',
  merchandise: 'الهدايا المؤسسية والطباعة',
  media: 'الإنتاج الإعلامي والمرئي',
};

export function formatPostCategoryAr(category?: string | null): string {
  const key = typeof category === 'string' ? category.trim() : '';
  if (!key) return 'غير مصنف';
  return BLOG_CATEGORY_LABELS_AR[key] ?? 'غير مصنف';
}

export function formatPostStateAr(state: PostPublishState): { label: string; tone: BadgeTone } {
  switch (state) {
    case 'published':
      return { label: 'منشور', tone: 'success' };
    case 'published_with_draft':
      return { label: 'منشور + مسودة أحدث', tone: 'info' };
    case 'draft':
    default:
      return { label: 'مسودة', tone: 'warning' };
  }
}

function readParam(
  params: Record<string, string | string[] | undefined> | undefined,
  key: string
): string {
  const val = params?.[key];
  if (Array.isArray(val)) return (val[0] ?? '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function parsePositiveInt(raw: string, fallback: number, max: number): number {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
}

/**
 * Queries paginated blog posts with server-side filtering before pagination and
 * detects simultaneous published + newer draft versions cleanly.
 */
export async function queryPostsOpsPage({
  payload,
  user,
  searchParams,
}: {
  payload: Payload;
  user: any;
  searchParams?: Record<string, string | string[] | undefined>;
}): Promise<PostsOpsPageResult> {
  const filters = {
    search: readParam(searchParams, 'search'),
    category: readParam(searchParams, 'category'),
    status: readParam(searchParams, 'status'),
  };

  if (!user || !hasRole(user, CAN_READ_POSTS_ROLES)) {
    return {
      forbidden: true,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
      filters,
    };
  }

  const page = parsePositiveInt(readParam(searchParams, 'page'), 1, 10000);
  const limit = parsePositiveInt(readParam(searchParams, 'limit'), 15, 50);

  const clauses: Where[] = [];
  if (filters.category && filters.category in BLOG_CATEGORY_LABELS_AR) {
    clauses.push({ category: { equals: filters.category } });
  }
  if (filters.status === 'published' || filters.status === 'draft') {
    clauses.push({ _status: { equals: filters.status } });
  }
  if (filters.search) {
    clauses.push({
      or: [
        { title: { contains: filters.search } },
        { slug: { contains: filters.search } },
        { author: { contains: filters.search } },
      ],
    });
  }

  const where: Where | undefined = clauses.length > 0 ? { and: clauses } : undefined;
  const accessOpts = { overrideAccess: false, user } as const;

  try {
    const result = await payload.find({
      collection: 'blog-posts',
      draft: true,
      locale: 'ar',
      where,
      page,
      limit,
      sort: '-updatedAt',
      depth: 0,
      ...accessOpts,
    });

    const ids = result.docs.map((doc: any) => doc.id);
    const publishedIds = new Set<string>();

    if (ids.length > 0) {
      const pubRes = await payload.find({
        collection: 'blog-posts',
        draft: false,
        locale: 'ar',
        where: {
          and: [
            { id: { in: ids } },
            { _status: { equals: 'published' } },
          ],
        },
        limit: ids.length,
        depth: 0,
        ...accessOpts,
      });
      for (const pub of pubRes.docs as any[]) {
        publishedIds.add(String(pub.id));
      }
    }

    const docs: PostOpsRow[] = (result.docs as any[]).map((doc) => {
      const hasPublishedVersion = publishedIds.has(String(doc.id));
      const latestIsDraft = doc._status !== 'published';
      let publishState: PostPublishState = 'draft';
      if (hasPublishedVersion && latestIsDraft) {
        publishState = 'published_with_draft';
      } else if (hasPublishedVersion || !latestIsDraft) {
        publishState = 'published';
      }

      return {
        id: doc.id,
        title: doc.title || `مقال #${doc.id}`,
        slug: doc.slug || '',
        author: doc.author || 'فريق موهبة التحريري',
        category: doc.category || '',
        publishState,
        hasPublishedVersion,
        readingTimeMinutes: typeof doc.readingTimeMinutes === 'number' ? doc.readingTimeMinutes : 4,
        updatedAt: doc.updatedAt,
      };
    });

    return {
      forbidden: false,
      docs,
      page: result.page ?? page,
      totalPages: Math.max(1, result.totalPages ?? 1),
      totalDocs: result.totalDocs ?? docs.length,
      filters,
    };
  } catch {
    return {
      forbidden: false,
      unavailable: true,
      docs: [],
      page: 1,
      totalPages: 1,
      totalDocs: 0,
      filters,
    };
  }
}

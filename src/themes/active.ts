/**
 * Code-Level Single-Entry Theme Gateway (B08).
 * Uses named re-exports (never a monolithic object) to preserve Next.js 16
 * Server/Client Component boundaries and per-route code splitting.
 * Switching themes is a one-line path change below.
 */
export {
  ThemeLayout,
  ThemeHeader,
  ThemeFooter,
  HomeView,
  StoreView,
  ProductView,
  BlogListView,
  BlogPostView,
  AboutView,
  ContactView,
  CmsPageView,
} from './mwheba';
export type {
  HomeViewProps,
  StoreViewProps,
  ProductViewProps,
  BlogListViewProps,
  BlogPostViewProps,
  BlogPostDetailData,
  AboutViewProps,
  ContactViewProps,
  CmsPageViewProps,
} from './mwheba';

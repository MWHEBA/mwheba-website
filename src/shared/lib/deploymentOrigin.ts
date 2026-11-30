export function isLoopbackHost(hostname: string): boolean {
  return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1' || hostname === '[::1]';
}

/**
 * Single validated deployment origin reader shared by SEO, sitemaps, robots,
 * and transactional email link generation (B07).
 * Accepts https:// origins, or http:// strictly for loopback hosts.
 */
export function getDeploymentOrigin(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.NEXT_PUBLIC_SERVER_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw.trim());
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      return undefined;
    }
    if (url.protocol === 'https:' || (url.protocol === 'http:' && isLoopbackHost(url.hostname))) {
      return url.origin;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

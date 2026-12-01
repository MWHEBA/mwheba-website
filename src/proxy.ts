import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { edgeRedirectEngine } from './modules/redirects/edgeRedirectEngine';

const BASE_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self';";

const ADMIN_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: blob: https:; font-src 'self' data: https://cdn.jsdelivr.net; worker-src 'self' blob:; connect-src 'self' https://cdn.jsdelivr.net; frame-ancestors 'self'; object-src 'none'; base-uri 'self';";

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  // OWASP recommendation: disable legacy XSS auditor when CSP is enforced
  'X-XSS-Protection': '0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Safe HSTS: 30 days without includeSubDomains or preload to prevent breaking unverified agency subdomains
  'Strict-Transport-Security': 'max-age=2592000',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // Baseline transitional CSP accommodating Next.js App Router and Payload Admin
  'Content-Security-Policy': BASE_CSP,
};

function applySecurityHeaders(response: NextResponse, pathname?: string): NextResponse {
  const isAdminPath = pathname === '/admin' || pathname?.startsWith('/admin/');
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!response.headers.has(key)) {
      response.headers.set(key, key === 'Content-Security-Policy' && isAdminPath ? ADMIN_CSP : value);
    }
  }
  return response;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function evaluateEmergencyLockdown(request: NextRequest): NextResponse | null {
  const mode = process.env.EMERGENCY_LOCKDOWN_MODE?.trim().toLowerCase();
  if (!mode || mode === 'off' || mode === 'false') return null;

  const { pathname } = request.nextUrl;
  // Preserve healthcheck endpoint so load balancers and Passenger monitors do not false-fail
  if (pathname === '/api/health') return null;

  if (mode === 'full' || mode === 'true') {
    const response = new NextResponse('503 Service Unavailable: Emergency lockdown mode is active.', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Retry-After': '300',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
    return applySecurityHeaders(response);
  }

  if (mode === 'readonly' && MUTATING_METHODS.has(request.method.toUpperCase())) {
    const response = NextResponse.json(
      {
        error: 'EMERGENCY_LOCKDOWN_READONLY',
        message: 'System is temporarily in read-only maintenance mode.',
      },
      {
        status: 503,
        headers: {
          'Retry-After': '300',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
    return applySecurityHeaders(response);
  }

  return null;
}

export function proxy(request: NextRequest) {
  const lockdownResponse = evaluateEmergencyLockdown(request);
  if (lockdownResponse) {
    return lockdownResponse;
  }

  const { pathname, search } = request.nextUrl;

  const evaluation = edgeRedirectEngine.evaluate(pathname, search);

  if (evaluation.action === 'GONE_410') {
    const response = new NextResponse('410 Gone: This legacy resource has been permanently decommissioned.', {
      status: 410,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'public, max-age=86400',
      },
    });
    return applySecurityHeaders(response);
  }

  if (evaluation.action === 'REDIRECT_301' && evaluation.destination) {
    const redirectUrl = new URL(evaluation.destination, request.url);
    const response = NextResponse.redirect(redirectUrl, 301);
    response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    return applySecurityHeaders(response);
  }

  if (evaluation.action === 'REQUIRES_REVIEW' && evaluation.destination) {
    const redirectUrl = new URL(evaluation.destination, request.url);
    const response = NextResponse.redirect(redirectUrl, 302);
    // Strict SEO rule: never permanently cache unreviewed/provisional redirects
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    response.headers.set('X-Redirect-Status', 'pending_owner_review');
    return applySecurityHeaders(response);
  }

  const response = NextResponse.next();
  return applySecurityHeaders(response, pathname);
}

// Backward-compatibility alias for test runners and legacy consumers
export const middleware = proxy;

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files with extensions (.svg, .png, .jpg, .jpeg, .gif, .webp)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

import { draftMode } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

function resolveSafeRedirectPath(rawRedirect: string | null, requestUrl: string): string {
  const candidate = rawRedirect?.trim() ?? '';
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) {
    return '/ar';
  }
  try {
    const reqOrigin = new URL(requestUrl).origin;
    const resolved = new URL(candidate, requestUrl);
    if (resolved.origin !== reqOrigin) {
      return '/ar';
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return '/ar';
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const safePath = resolveSafeRedirectPath(searchParams.get('redirect'), req.url);

  const draft = await draftMode();
  draft.disable();

  return NextResponse.redirect(new URL(safePath, req.url));
}

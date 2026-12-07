import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import next from 'next';

describe('DES-02: Bilingual Layout, Token Linkage & Admin CSS Isolation', () => {
  const rootDir = process.cwd();
  const arHtmlPath = path.join(rootDir, '.next', 'server', 'app', 'ar.html');
  const enHtmlPath = path.join(rootDir, '.next', 'server', 'app', 'en.html');

  function extractCssPathsFromHtml(html: string): string[] {
    const matches = html.match(/\/_next\/static\/[^"'\s>]+\.css/g) || [];
    return Array.from(new Set(matches));
  }

  it('prerenders Arabic HTML with lang="ar" and dir="rtl"', () => {
    expect(fs.existsSync(arHtmlPath)).toBe(true);
    const arHtml = fs.readFileSync(arHtmlPath, 'utf8');
    expect(arHtml).toMatch(/<html[^>]*lang="ar"[^>]*dir="rtl"/);
  });

  it('prerenders English HTML with lang="en" and dir="ltr"', () => {
    expect(fs.existsSync(enHtmlPath)).toBe(true);
    const enHtml = fs.readFileSync(enHtmlPath, 'utf8');
    expect(enHtml).toMatch(/<html[^>]*lang="en"[^>]*dir="ltr"/);
  });

  it('bundles core.css CSS tokens into the frontend build output', () => {
    expect(fs.existsSync(arHtmlPath)).toBe(true);
    const arHtml = fs.readFileSync(arHtmlPath, 'utf8');
    const frontendCssPaths = extractCssPathsFromHtml(arHtml);
    expect(frontendCssPaths.length).toBeGreaterThan(0);

    const allFrontendCss = frontendCssPaths
      .map((cssUrl) => {
        const relPath = cssUrl.replace(/^\/_next\//, '');
        const fullPath = path.join(rootDir, '.next', relPath);
        expect(fs.existsSync(fullPath)).toBe(true);
        return fs.readFileSync(fullPath, 'utf8');
      })
      .join('\n');
    expect(allFrontendCss).toContain('--bg-primary:#f5f5f2');
    expect(allFrontendCss).toContain('--brand-primary:#01578a');
    expect(allFrontendCss).toContain('--brand-primary-dark:#013b5e');
    expect(allFrontendCss).toContain('--brand-primary-light:#0273b5');
    expect(allFrontendCss).toContain('--brand-accent:#b91c1c');
    expect(allFrontendCss).toContain('--status-error:#b91c1c');
    expect(allFrontendCss).toContain('--status-warning:#b45309');
    expect(allFrontendCss).toMatch(/\[dir=["']?ltr["']?\][^}]*text-align:\s*start/);
  });

  describe('Live HTTP Server Locale Routing & Response Inspection', () => {
    let server: http.Server;
    let baseUrl: string;

    beforeAll(async () => {
      const app = next({
        dev: false,
        dir: rootDir,
      });
      await app.prepare();
      const handle = app.getRequestHandler();

      server = http.createServer((req, res) => {
        handle(req, res);
      });

      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address() as { port: number };
          baseUrl = `http://127.0.0.1:${addr.port}`;
          resolve();
        });
      });
    }, 30000);

    afterAll(async () => {
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('GET / responds with HTTP 200 serving default Arabic version (lang="ar", dir="rtl")', async () => {
      const res = await fetch(`${baseUrl}/`);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toMatch(/<html[^>]*lang="ar"[^>]*dir="rtl"/);
      expect(text).toContain('تصميم الهوية التجارية');
    });

    it('GET /ar responds with HTTP 200 serving explicit Arabic version (lang="ar", dir="rtl")', async () => {
      const res = await fetch(`${baseUrl}/ar`);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toMatch(/<html[^>]*lang="ar"[^>]*dir="rtl"/);
      expect(text).toContain('تصميم الهوية التجارية');
    });

    it('GET /en responds with HTTP 200 serving English version (lang="en", dir="ltr")', async () => {
      const res = await fetch(`${baseUrl}/en`);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toMatch(/<html[^>]*lang="en"[^>]*dir="ltr"/);
      expect(text).toContain('Brand Architecture, Digital Platforms');
    });

    it('GET /ar/design-system responds with HTTP 200 serving Arabic UI primitives showcase', async () => {
      const res = await fetch(`${baseUrl}/ar/design-system`);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toMatch(/<html[^>]*lang="ar"[^>]*dir="rtl"/);
      expect(text).toContain('مكونات الواجهة وتجارة الشركات');
      expect(text).toContain('stepper-input');
      expect(text).toContain('badge-warning');
    });

    it('GET /en/design-system responds with HTTP 200 serving English UI primitives showcase', async () => {
      const res = await fetch(`${baseUrl}/en/design-system`);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toMatch(/<html[^>]*lang="en"[^>]*dir="ltr"/);
      expect(text).toContain('Corporate Component Architecture');
      expect(text).toContain('stepper-input');
      expect(text).toContain('badge-warning');
    });

    it('GET /invalid-locale responds with HTTP 404', async () => {
      const res = await fetch(`${baseUrl}/fr`);
      expect(res.status).toBe(404);
    });

    it('maintains strict CSS isolation: Payload /admin HTML never imports frontend CSS bundle', async () => {
      const arHtml = fs.readFileSync(arHtmlPath, 'utf8');
      const frontendCssPaths = extractCssPathsFromHtml(arHtml);
      expect(frontendCssPaths.length).toBeGreaterThan(0);

      const isSharedFontOrTokenChunk = (cssPath: string): boolean => {
        const relPath = cssPath.replace(/^\/_next\//, '');
        const fullPath = path.join(rootDir, '.next', relPath);
        if (!fs.existsSync(fullPath)) return false;
        const css = fs.readFileSync(fullPath, 'utf8');
        const stripped = css
          .replace(/@font-face\{[^}]*\}/g, '')
          .replace(
            /\.[A-Za-z0-9_-]+\{(?:font-family:[^;}]+;?|font-style:[^;}]+;?|--font-cairo:[^;}]+;?)+\}/g,
            '',
          )
          .replace(/:root\{(?:--[a-z0-9-]+:[^;}]+;?)+\}/g, '')
          .trim();
        return stripped === '';
      };

      const storefrontCssPaths = frontendCssPaths.filter(
        (cssPath) => !isSharedFontOrTokenChunk(cssPath),
      );
      expect(storefrontCssPaths.length).toBeGreaterThan(0);

      const adminRes = await fetch(`${baseUrl}/admin`);
      const adminHtml = await adminRes.text();
      for (const cssPath of storefrontCssPaths) {
        expect(adminHtml).not.toContain(cssPath);
      }
    });

    it('isolates (portal) /ar/checkout inside .portal-scope without rendering .theme-mwheba', async () => {
      const res = await fetch(`${baseUrl}/ar/checkout`);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain('portal-scope');
      expect(html).not.toContain('theme-mwheba');
    });
  });
});

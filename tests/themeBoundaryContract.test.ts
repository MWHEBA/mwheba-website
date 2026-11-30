import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as activeTheme from '@/themes/active';

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Step 3 / Theme Boundary & Payload Config Modularity Contract', () => {
  const rootDir = process.cwd();

  it('keeps src/payload.config.ts thin (< 250 lines) and delegates collection overrides to modules', () => {
    const configPath = path.join(rootDir, 'src', 'payload.config.ts');
    const source = fs.readFileSync(configPath, 'utf8');
    const lineCount = source.split(/\r?\n/).length;

    expect(lineCount).toBeLessThan(250);
    expect(source).toContain('AddressesOverride');
    expect(source).toContain('CartsOverride');
    expect(source).toContain('OrdersOverride');
  });

  it('exports all required named shell and storefront view symbols from src/themes/active.ts', () => {
    const requiredExports = [
      'ThemeLayout',
      'ThemeHeader',
      'ThemeFooter',
      'HomeView',
      'StoreView',
      'ProductView',
      'BlogListView',
      'BlogPostView',
      'AboutView',
      'ContactView',
      'CmsPageView',
    ] as const;

    for (const key of requiredExports) {
      expect(activeTheme[key]).toBeDefined();
      expect(typeof activeTheme[key]).toBe('function');
    }
  });

  it('enforces Presentational Theme Contract: zero Payload or server DB imports inside src/themes/', () => {
    const themesDir = path.join(rootDir, 'src', 'themes');
    const themeFiles = collectFiles(themesDir).filter((f) => /\.(ts|tsx)$/.test(f));
    expect(themeFiles.length).toBeGreaterThanOrEqual(10);

    const forbiddenImportPatterns = [
      /from\s+['"]payload['"]/,
      /from\s+['"]@payloadcms\//,
      /from\s+['"]@\/payload\.config['"]/,
      /from\s+['"]@\/lib\/payload['"]/,
      /getPayload\s*\(/,
      /getPayloadClient\s*\(/,
    ];

    for (const file of themeFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of forbiddenImportPatterns) {
        expect(content, `${path.relative(rootDir, file)} matched forbidden pattern ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('routes all 8 retained storefront pages through @/themes/active', () => {
    const retainedPages = [
      'src/app/(frontend)/[locale]/(storefront)/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/store/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/store/[slug]/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/blog/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/blog/[slug]/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/about/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/contact/page.tsx',
      'src/app/(frontend)/[locale]/(storefront)/[...slug]/page.tsx',
    ];

    for (const relPath of retainedPages) {
      const content = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
      expect(content, `${relPath} must import its view from @/themes/active`).toContain("from '@/themes/active'");
    }
  });
});

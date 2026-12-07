import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

describe('Step 4: Modular payload.config.ts & Theme Boundary', () => {
  const rootDir = process.cwd();

  it('keeps src/payload.config.ts thin (< 250 lines) and wired to extracted overrides', () => {
    const configPath = path.join(rootDir, 'src', 'payload.config.ts');
    const content = fs.readFileSync(configPath, 'utf8');
    const lines = content.split(/\r?\n/);

    expect(lines.length).toBeLessThan(250);
    expect(content).toContain('addressesCollectionOverride');
    expect(content).toContain('cartsCollectionOverride');
    expect(content).toContain('ordersCollectionOverride');
    expect(content).toContain('productsCollectionOverride');
    expect(content).toContain('variantsCollectionOverride');
  });

  it('exports all required named symbols from src/themes/active.ts without a monolithic object', async () => {
    const activePath = path.join(rootDir, 'src', 'themes', 'active.ts');
    const source = fs.readFileSync(activePath, 'utf8');

    expect(source).not.toMatch(/export\s+default\s+/);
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
    ];

    for (const sym of requiredExports) {
      expect(source).toContain(sym);
    }

    const mod = await import('@/themes/active');
    for (const sym of requiredExports) {
      expect(typeof (mod as Record<string, unknown>)[sym]).toBe('function');
    }
  });

  it('enforces Presentational Theme Contract: zero DB or Payload imports inside src/themes/', () => {
    const themesDir = path.join(rootDir, 'src', 'themes');
    const files = walkFiles(themesDir).filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(0);

    const forbiddenImportPatterns = [
      /from\s+['"]payload['"]/,
      /from\s+['"]@payloadcms\//,
      /from\s+['"]@\/payload\.config['"]/,
      /from\s+['"]@\/lib\/payload['"]/,
      /from\s+['"][^'"]*\/services\//,
    ];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const pattern of forbiddenImportPatterns) {
        expect(content, `Forbidden import ${pattern} in ${path.relative(rootDir, filePath)}`).not.toMatch(pattern);
      }
    }
  });

  it('wires all 8 retained storefront pages to @/themes/active', () => {
    const retainedPages: Array<{ relPath: string; expectedView: string }> = [
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/page.tsx', expectedView: 'HomeView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/store/page.tsx', expectedView: 'StoreView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/store/[slug]/page.tsx', expectedView: 'ProductView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/blog/page.tsx', expectedView: 'BlogListView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/blog/[slug]/page.tsx', expectedView: 'BlogPostView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/about/page.tsx', expectedView: 'AboutView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/contact/page.tsx', expectedView: 'ContactView' },
      { relPath: 'src/app/(frontend)/[locale]/(storefront)/[...slug]/page.tsx', expectedView: 'CmsPageView' },
    ];

    for (const { relPath, expectedView } of retainedPages) {
      const fullPath = path.join(rootDir, relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      expect(content, `${relPath} must import from @/themes/active`).toContain("from '@/themes/active'");
      expect(content, `${relPath} must render ${expectedView}`).toContain(expectedView);
    }
  });

  it('scopes all non-keyframe theme.css selectors under .theme-mwheba and removes dead globals.css', () => {
    expect(fs.existsSync(path.join(rootDir, 'src', 'styles', 'globals.css'))).toBe(false);
    expect(fs.existsSync(path.join(rootDir, 'src', 'styles', 'core.css'))).toBe(true);
    expect(fs.existsSync(path.join(rootDir, 'src', 'styles', 'portal.css'))).toBe(true);

    const themeCss = fs.readFileSync(path.join(rootDir, 'src', 'themes', 'mwheba', 'theme.css'), 'utf8');
    const root = postcss.parse(themeCss);
    const unscoped: string[] = [];

    root.walkRules((rule) => {
      if (rule.parent && rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) {
        return;
      }
      for (const sel of rule.selectors) {
        if (!sel.includes('.theme-mwheba')) {
          unscoped.push(sel.trim());
        }
      }
    });

    expect(unscoped).toEqual([]);
  });

  it('enforces SSOT base tokens (tokens.css) imported by both core.css and admin-tokens.css', () => {
    const tokensPath = path.join(rootDir, 'src', 'styles', 'tokens.css');
    const coreCss = fs.readFileSync(path.join(rootDir, 'src', 'styles', 'core.css'), 'utf8');
    const adminTokensCss = fs.readFileSync(
      path.join(rootDir, 'src', 'modules', 'admin', 'styles', 'admin-tokens.css'),
      'utf8',
    );

    expect(fs.existsSync(tokensPath)).toBe(true);
    expect(coreCss).toMatch(/@import\s+['"]\.\/tokens\.css['"];/);
    expect(adminTokensCss).toMatch(/@import\s+['"]\.\.\/\.\.\/\.\.\/styles\/tokens\.css['"];/);
  });

  it('eliminates static inline style={{}} across shared UI, modules, themes, and frontend routes', () => {
    const targetDirs = [
      path.join(rootDir, 'src', 'shared'),
      path.join(rootDir, 'src', 'modules'),
      path.join(rootDir, 'src', 'themes'),
      path.join(rootDir, 'src', 'app', '(frontend)'),
    ];
    const dynamicAllowlist = new Set(['src/shared/ui/studio/AnimatedText.tsx']);
    const violations: string[] = [];

    for (const dir of targetDirs) {
      for (const filePath of walkFiles(dir)) {
        if (!/\.(ts|tsx)$/.test(filePath)) continue;
        const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
        if (dynamicAllowlist.has(rel)) continue;
        const content = fs.readFileSync(filePath, 'utf8');
        if (content.includes('style={{')) {
          violations.push(rel);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});

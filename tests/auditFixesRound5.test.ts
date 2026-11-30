import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';

const disableDraftMock = vi.fn();
vi.mock('next/headers', () => ({
  draftMode: async () => ({ disable: disableDraftMock, enable: vi.fn(), isEnabled: false }),
}));

import { GET as exitPreviewGet } from '@/app/api/exit-preview/route';

function walkTsxFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkTsxFiles(full));
    } else if (/\.tsx$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

describe('Re-Review Audit Round 5 Fixes', () => {
  it('blocks Open Redirects in GET /api/exit-preview while allowing safe internal paths', async () => {
    const evilInputs = [
      'https://evil.example/phish',
      'http://evil.example',
      '//evil.example/phish',
      '/\\evil.example',
      'javascript:alert(1)',
    ];

    for (const redirectTarget of evilInputs) {
      const req = new NextRequest(
        `http://localhost:3000/api/exit-preview?redirect=${encodeURIComponent(redirectTarget)}`
      );
      const res = await exitPreviewGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('http://localhost:3000/ar');
    }

    const safeReq = new NextRequest('http://localhost:3000/api/exit-preview?redirect=%2Fen%2Fabout%3Fpreview%3D0');
    const safeRes = await exitPreviewGet(safeReq);
    expect(safeRes.status).toBe(307);
    expect(safeRes.headers.get('location')).toBe('http://localhost:3000/en/about?preview=0');
  });

  it('contains zero hardcoded inline hex or rgb/rgba colors in TSX component styles', () => {
    const hits: string[] = [];
    for (const dir of ['src/modules', 'src/app', 'src/shared/ui']) {
      const fullDir = path.join(process.cwd(), dir);
      if (!fs.existsSync(fullDir)) continue;
      for (const filePath of walkTsxFiles(fullDir)) {
        const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (/color:|backgroundColor:|borderColor:|border:/.test(line) && /(#[0-9a-fA-F]{3,8}\b|rgba?\()/.test(line)) {
            hits.push(`${path.relative(process.cwd(), filePath)}:${idx + 1}: ${line.trim()}`);
          }
        });
      }
    }
    expect(hits).toEqual([]);
  });
});

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { POST as submitBankTransfer } from '@/app/api/payments/bank-transfer/submit/route';
import { POST as verifyBankTransfer } from '@/app/api/payments/bank-transfer/verify/route';
import { POST as approveOrderProof } from '@/app/api/orders/[id]/proof/approve/route';
import { POST as transitionFulfillmentJob } from '@/app/api/fulfillment/jobs/[id]/transition/route';
import nextConfig from '../next.config.mjs';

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

describe('Re-Review Audit Round 4 Fixes', () => {
  it('defines every frontend CSS custom property referenced in src/ (excluding Payload --theme-* and --font-cairo)', () => {
    const srcFiles = walkFiles(path.join(process.cwd(), 'src')).filter((f) => /\.(ts|tsx|css)$/.test(f));
    const defined = new Set<string>(['--font-cairo']);
    const used = new Map<string, string[]>();

    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const m of content.matchAll(/--([a-zA-Z0-9_-]+)\s*:/g)) {
        defined.add(`--${m[1]}`);
      }
      for (const m of content.matchAll(/["']--([a-zA-Z0-9_-]+)["']\s*\]\s*=/g)) {
        defined.add(`--${m[1]}`);
      }
      for (const m of content.matchAll(/var\((--[a-zA-Z0-9_-]+)(?:\s*,|\s*\))/g)) {
        const varName = m[1];
        if (varName.startsWith('--theme-')) continue;
        if (!used.has(varName)) used.set(varName, []);
        used.get(varName)!.push(path.relative(process.cwd(), filePath));
      }
    }

    const undefinedVars: Array<{ variable: string; files: string[] }> = [];
    for (const [variable, files] of used.entries()) {
      if (!defined.has(variable)) {
        undefinedVars.push({ variable, files: [...new Set(files)] });
      }
    }

    expect(undefinedVars).toEqual([]);
  });

  it('rejects cross-origin POST requests on payment and fulfillment HTTP wrappers with 403 FORBIDDEN_ORIGIN', async () => {
    const crossHeaders = {
      origin: 'https://attacker.example',
      'content-type': 'application/json',
    };

    const submitRes = await submitBankTransfer(
      new NextRequest('http://localhost:3000/api/payments/bank-transfer/submit', {
        method: 'POST',
        headers: crossHeaders,
        body: JSON.stringify({ orderId: 1 }),
      })
    );
    expect(submitRes.status).toBe(403);
    expect((await submitRes.json()).error).toContain('FORBIDDEN_ORIGIN');

    const verifyRes = await verifyBankTransfer(
      new NextRequest('http://localhost:3000/api/payments/bank-transfer/verify', {
        method: 'POST',
        headers: crossHeaders,
        body: JSON.stringify({ transferId: 1, action: 'approve' }),
      })
    );
    expect(verifyRes.status).toBe(403);
    expect((await verifyRes.json()).error).toContain('FORBIDDEN_ORIGIN');

    const proofRes = await approveOrderProof(
      new NextRequest('http://localhost:3000/api/orders/1/proof/approve', {
        method: 'POST',
        headers: crossHeaders,
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: '1' }) }
    );
    expect(proofRes.status).toBe(403);
    expect((await proofRes.json()).error).toContain('FORBIDDEN_ORIGIN');

    const jobRes = await transitionFulfillmentJob(
      new NextRequest('http://localhost:3000/api/fulfillment/jobs/1/transition', {
        method: 'POST',
        headers: crossHeaders,
        body: JSON.stringify({ to: 'in_production' }),
      }),
      { params: Promise.resolve({ id: '1' }) }
    );
    expect(jobRes.status).toBe(403);
    expect((await jobRes.json()).error).toContain('FORBIDDEN_ORIGIN');
  });

  it('aligns X-XSS-Protection: 0 in next.config.mjs with src/proxy.ts', async () => {
    const headerRules = await (nextConfig as { headers?: () => Promise<Array<{ headers: Array<{ key: string; value: string }> }>> }).headers?.();
    const allHeaders = (headerRules ?? []).flatMap((rule) => rule.headers);
    const xssHeader = allHeaders.find((h) => h.key.toLowerCase() === 'x-xss-protection');
    expect(xssHeader?.value).toBe('0');

    const proxySource = fs.readFileSync(path.join(process.cwd(), 'src', 'proxy.ts'), 'utf8');
    expect(proxySource).toContain("'X-XSS-Protection': '0'");
  });
});

import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { getPayload, type Payload } from 'payload';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import config from '@/payload.config';
import { POST as accountMutation } from '@/app/api/account/[operation]/route';
import { normalizeCustomerUsername, validCustomerUsername } from '@/modules/identity/logic/accountPaths';

const origin = 'http://127.0.0.1:3000';
vi.stubEnv('NEXT_PUBLIC_SITE_URL', origin);
const password = 'Usern@me-Test-Pass-123!';

describe('Email or username login', () => {
  let payload: Payload;
  const createdUserIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  afterAll(async () => {
    for (const id of createdUserIds) {
      await payload.delete({ collection: 'users', id, overrideAccess: true }).catch(() => undefined);
    }
  });

  function callAccount(operation: string, body: Record<string, unknown>, cookie?: string) {
    const headers = new Headers({ origin, 'content-type': 'application/json' });
    if (cookie) headers.set('cookie', cookie);
    const request = new NextRequest(`${origin}/api/account/${operation}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    return accountMutation(request, { params: Promise.resolve({ operation }) });
  }

  function extractCookie(response: Response): string {
    return response.headers
      .getSetCookie()
      .map((entry) => entry.split(';', 1)[0])
      .filter((pair) => pair.includes('=') && !pair.endsWith('='))
      .join('; ');
  }

  it('validates and normalizes customer usernames', () => {
    expect(normalizeCustomerUsername('  Mo.Ali_99  ')).toBe('mo.ali_99');
    expect(validCustomerUsername('mo.ali_99')).toBe(true);
    expect(validCustomerUsername('ab')).toBe(false);
    expect(validCustomerUsername('user@example.com')).toBe(false);
    expect(validCustomerUsername('bad user')).toBe(false);
  });

  it('allows customer login with either email or username and profile username updates', async () => {
    const suffix = randomUUID().slice(0, 8);
    const email = `user-${suffix}@example.test`;
    const initialUsername = `buyer_${suffix}`;
    const updatedUsername = `buyer.new_${suffix}`;

    const user = await payload.create({
      collection: 'users',
      data: {
        email,
        username: initialUsername,
        password,
        name: 'Test Buyer',
        roles: ['customer'],
      },
      context: { isSystemSeed: true },
      overrideAccess: true,
    });
    createdUserIds.push(user.id);

    // 1. Login via identifier = username (mixed case + whitespace)
    const loginByUsername = await callAccount('login', {
      locale: 'ar',
      identifier: `  ${initialUsername.toUpperCase()}  `,
      password,
    });
    expect(loginByUsername.status).toBe(200);
    const usernamePayload = await loginByUsername.json();
    expect(usernamePayload).toMatchObject({
      success: true,
      profile: { email, username: initialUsername },
    });

    // 2. Login via identifier = email
    const loginByEmail = await callAccount('login', {
      locale: 'en',
      identifier: email,
      password,
    });
    expect(loginByEmail.status).toBe(200);
    const cookie = extractCookie(loginByEmail);
    expect(cookie).toContain('payload-token=');

    // 3. Reject invalid username update in profile
    const invalidProfileUpdate = await callAccount(
      'profile',
      { locale: 'en', username: 'invalid@name', name: 'Test Buyer' },
      cookie,
    );
    expect(invalidProfileUpdate.status).toBe(400);

    // 4. Update username in profile and sign in with the new username
    const validProfileUpdate = await callAccount(
      'profile',
      { locale: 'en', username: updatedUsername, name: 'Test Buyer' },
      cookie,
    );
    expect(validProfileUpdate.status).toBe(200);

    const loginByUpdatedUsername = await callAccount('login', {
      locale: 'en',
      identifier: updatedUsername,
      password,
    });
    expect(loginByUpdatedUsername.status).toBe(200);
    expect(await loginByUpdatedUsername.json()).toMatchObject({
      success: true,
      profile: { email, username: updatedUsername },
    });

    // 5. Reject wrong password
    const badPassword = await callAccount('login', {
      locale: 'en',
      identifier: updatedUsername,
      password: 'WrongPassword123!',
    });
    expect(badPassword.status).toBe(401);
  });

  it('supports staff login via payload.login with username or email while keeping storefront gate', async () => {
    const suffix = randomUUID().slice(0, 8);
    const email = `staff-${suffix}@example.test`;
    const username = `staff_${suffix}`;

    const staff = await payload.create({
      collection: 'users',
      data: {
        email,
        username,
        password,
        name: 'Test Staff',
        roles: ['operations'],
      },
      context: { isSystemSeed: true },
      overrideAccess: true,
    });
    createdUserIds.push(staff.id);

    const byUsername = await payload.login({
      collection: 'users',
      data: { username, password },
      depth: 0,
    });
    expect(byUsername.user?.email).toBe(email);
    expect(byUsername.token).toBeTruthy();

    const byEmail = await payload.login({
      collection: 'users',
      data: { email, password },
      depth: 0,
    });
    expect(byEmail.user?.username).toBe(username);
    expect(byEmail.token).toBeTruthy();

    // Staff must still be blocked on storefront customer login endpoint
    const storefrontAttempt = await callAccount('login', {
      locale: 'en',
      identifier: username,
      password,
    });
    expect(storefrontAttempt.status).toBe(401);
  });
});

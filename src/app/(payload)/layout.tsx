import { Cairo } from 'next/font/google';
import config from '@payload-config';
import '@payloadcms/next/css';
import '@/modules/admin/styles/admin-tokens.css';
import '@/modules/admin/styles/payload-theme.css';
import '@/modules/admin/styles/admin-primitives.css';
import '@/modules/admin/styles/payload-shell.css';
import type { ServerFunctionClient } from 'payload';
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import type { ReactNode } from 'react';
import { importMap } from './admin/importMap';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  display: 'swap',
  variable: '--font-cairo',
  weight: ['300', '400', '500', '600', '700'],
});

const serverFunction: ServerFunctionClient = async (args) => {
  'use server';
  return handleServerFunctions({ ...args, config, importMap });
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <RootLayout
      config={config}
      importMap={importMap}
      serverFunction={serverFunction}
      htmlProps={{ className: cairo.variable }}
    >
      {children}
    </RootLayout>
  );
}

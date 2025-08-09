import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from '@/components/providers';
import '@/styles/globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: {
    template: '%s | POLIGAP',
    default: 'POLIGAP - AI-Powered Compliance Platform',
  },
  description: 'Multi-tenant, AI-powered compliance platform that enables businesses to upload policy documents, detect gaps against regulatory frameworks, and generate remediation plans.',
  keywords: ['compliance', 'GDPR', 'HIPAA', 'policy', 'AI', 'document analysis', 'regulatory'],
  authors: [{ name: 'POLIGAP Team' }],
  creator: 'POLIGAP',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://poligap.com',
    title: 'POLIGAP - AI-Powered Compliance Platform',
    description: 'Multi-tenant, AI-powered compliance platform for document compliance analysis.',
    siteName: 'POLIGAP',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'POLIGAP - AI-Powered Compliance Platform',
    description: 'Multi-tenant, AI-powered compliance platform for document compliance analysis.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#04060f',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'ArthaDrishti Reel Studio — AI-Powered Financial Content',
  description:
    'Generate 60-second multilingual educational reels about mutual funds, SIP, insurance, and personal finance using AI. Powered by ArthaDrishti.',
  keywords: ['ArthaDrishti', 'financial education', 'SIP', 'mutual fund', 'Marathi', 'reel generator', 'AI video'],
  authors: [{ name: 'ArthaDrishti' }],
  icons: { icon: '/assets/favicon.ico' },
  openGraph: {
    title: 'ArthaDrishti Reel Studio',
    description: 'AI-powered Marathi financial education reel generator',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

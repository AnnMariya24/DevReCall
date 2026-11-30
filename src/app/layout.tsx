import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'DevRecall — Your projects, remembered',
  description: 'A home for every project setup, decision, and detail.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

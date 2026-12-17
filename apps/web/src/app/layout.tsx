import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'SetuDB',
  description: 'Your database. Your AI. Your rules.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';
import '@fontsource-variable/inter/index.css';
import './globals.css';
import { Providers } from './providers';
export const metadata: Metadata = {
  title: 'Careline · Patient directory',
  description: 'Clinic patient management',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

'use client';
import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, useTheme } from 'next-themes';
import { Toaster } from 'sonner';
import { ApiError } from '@/lib/api';

function Notifications() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      position="bottom-center"
      richColors
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  );
}
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20000,
            retry: (n, error) => n < 1 && (!(error instanceof ApiError) || error.status >= 500),
            retryDelay: 500,
          },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange>
      <QueryClientProvider client={client}>
        {children}
        <Notifications />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

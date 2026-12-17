'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="grid min-h-screen place-content-center gap-4 text-center">
      <h1 className="text-xl font-bold">Unable to load Careline</h1>
      <Button onClick={reset}>Retry</Button>
    </main>
  );
}

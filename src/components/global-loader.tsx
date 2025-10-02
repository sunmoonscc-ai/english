
'use client';

import { useLoading } from '@/contexts/loading-context';
import { Loader2 } from 'lucide-react';

export function GlobalLoader() {
  const { isLoading } = useLoading();
  const loadingMessage = 'Wait a moment...';

  if (!isLoading) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm">
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
      {loadingMessage && <p className="mt-4 text-lg text-foreground">{loadingMessage}</p>}
    </div>
  );
}

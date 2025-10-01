
"use client";

import { useLoading } from "@/hooks/use-loading";
import { Loader2 } from "lucide-react";

export function GlobalLoader() {
  const { isLoading, loadingMessage } = useLoading();

  if (!isLoading) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[999] flex h-screen w-full items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        {loadingMessage && (
          <span className="text-lg font-semibold text-muted-foreground">
            {loadingMessage}
          </span>
        )}
      </div>
    </div>
  );
}

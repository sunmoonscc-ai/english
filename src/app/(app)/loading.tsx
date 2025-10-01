import { Loader2 } from "lucide-react";
import { Translatable } from "@/components/translatable";

export default function Loading() {
  // You can add any UI inside Loading, including a Skeleton.
  return (
    <div className="flex h-full w-full items-center justify-center bg-background/50 backdrop-blur-sm absolute inset-0 z-50">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <span className="text-lg font-semibold text-muted-foreground">
          <Translatable>Loading...</Translatable>
        </span>
      </div>
    </div>
  );
}

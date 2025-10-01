
"use client";

import { Translatable } from "@/components/translatable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ManageLearningPage() {
  return (
    <div className="container mx-auto flex h-full items-center justify-center p-4 md:p-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-2xl font-bold">
            <Translatable>Coming Soon</Translatable>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground">
            <Translatable>
              We are preparing this feature. Please check back later.
            </Translatable>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

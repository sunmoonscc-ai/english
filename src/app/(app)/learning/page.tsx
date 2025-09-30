
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";

export default function LearningPage() {
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Learning</Translatable></h1>
        <Card>
          <CardHeader>
            <CardTitle><Translatable>Role-Playing</Translatable></CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              <Translatable>
                Role-playing scenarios will be available here soon.
              </Translatable>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

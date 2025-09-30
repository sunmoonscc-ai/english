"use client";

import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Dashboard</Translatable></h1>
        <Card>
          <CardHeader>
            <CardTitle><Translatable>Welcome to EduSim English!</Translatable></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-muted-foreground">
              <Translatable>
                {user?.displayName ? `Hello, ${user.displayName}!` : "Hello!"} We're glad to have you here.
              </Translatable>
            </div>
            <div className="mt-2 text-muted-foreground">
              <Translatable>
                Use the navigation on the left to explore the features.
              </Translatable>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

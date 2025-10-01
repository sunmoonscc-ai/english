"use client";

import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <Card>
          <CardHeader>
            <CardTitle>Welcome to EduSim English!</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-muted-foreground">
              {user?.displayName ? `Hello, ${user.displayName}!` : "Hello!"} We're glad to have you here.
            </div>
            <div className="mt-2 text-muted-foreground">
              Use the navigation on the left to explore the features.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

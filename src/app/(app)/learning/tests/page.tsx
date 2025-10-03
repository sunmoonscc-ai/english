
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Coffee, Loader2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy } from "firebase/firestore";

interface TestCategory {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  disabled: boolean;
}

// This will now be dynamically populated
// const testCategories: TestCategory[] = [
//   {
//     id: "cafe",
//     title: "Cafe",
//     description: "Practice ordering and making small talk in a cafe setting.",
//     icon: Coffee,
//     href: "/learning/tests/role-play",
//     disabled: false,
//   },
// ];

export default function LearningTestsCategoryPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [testCategories, setTestCategories] = useState<TestCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchScenarios = async () => {
      try {
        const q = query(collection(db, "rolePlayScenarios"), orderBy("title"));
        const querySnapshot = await getDocs(q);
        const scenarios = querySnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            title: data.title,
            description: data.description || `Practice a conversation in a ${data.title} setting.`,
            icon: Coffee, // You can make this dynamic later if you store icon names in Firestore
            href: "/learning/tests/role-play", // We can add ?scenarioId=${doc.id} later
            disabled: false,
          };
        });
        setTestCategories(scenarios);
      } catch (error) {
        console.error("Error fetching role-play scenarios:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchScenarios();
  }, []);

  const handleCardClick = async (category: TestCategory) => {
    if (category.disabled || !user) return;
    
    router.push(`${category.href}?from=learning-tests`);
  };

  if (isLoading) {
      return (
          <div className="container mx-auto p-4 md:p-8 flex justify-center">
              <Loader2 className="h-8 w-8 animate-spin" />
          </div>
      )
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Role-Play</h1>
        <p className="text-muted-foreground">
          Choose a scenario to practice your English conversation skills.
        </p>
      </div>
       {testCategories.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
            {testCategories.map((category) => {
              const Icon = category.icon;
              const isClickable = !category.disabled;

              return (
                <Card
                  key={category.id}
                  className={cn(
                    "h-full overflow-hidden transition-shadow duration-300 flex flex-col relative",
                    !isClickable
                      ? "bg-muted/50 cursor-not-allowed"
                      : "hover:shadow-xl cursor-pointer"
                  )}
                  onClick={isClickable ? () => handleCardClick(category) : undefined}
                  aria-disabled={!isClickable}
                >
                  <CardHeader className="relative h-28 w-full p-0 bg-secondary flex items-center justify-center">
                    <Icon className={cn("h-8 w-8", !isClickable ? "text-muted-foreground" : "text-primary")} />
                  </CardHeader>
                  <CardContent className="pt-4 flex-grow">
                    <CardTitle className="text-lg">
                      {category.title}
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs text-muted-foreground">
                      {category.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
             <div className="mt-6">
                <Card>
                    <CardContent className="pt-6 text-center">
                        <p className="text-muted-foreground">No role-play scenarios found. Please check back later.</p>
                    </CardContent>
                </Card>
            </div>
        )}
    </div>
  );
}


"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BookOpen, PenSquare } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useLoading } from "@/contexts/loading-context";

interface TestCategory {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
}

const testCategories: TestCategory[] = [
  {
    id: "reading",
    title: "Reading Test",
    description: "Manage questions for the reading comprehension test.",
    icon: BookOpen,
    href: "/level-test/manage/reading",
  },
  {
    id: "writing",
    title: "Writing Test",
    description: "Manage questions for the writing evaluation test.",
    icon: PenSquare,
    href: "/level-test/manage/writing",
  },
];

export default function ManageQuestionsCategoryPage() {
  const router = useRouter();
  const { withLoading } = useLoading();

  const handleCardClick = (href: string) => {
    withLoading(async () => {
      router.push(href);
      // We add a small delay to ensure the loading screen is visible
      // during the page transition.
      await new Promise(resolve => setTimeout(resolve, 100));
    }, "Navigating...");
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Manage Questions</h1>
        <p className="text-muted-foreground">
          Select a test category to add, edit, or delete questions.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
        {testCategories.map((category) => {
          const Icon = category.icon;
          return (
            <Card
              key={category.id}
              className="h-full overflow-hidden transition-shadow duration-300 flex flex-col hover:shadow-xl cursor-pointer"
              onClick={() => handleCardClick(category.href)}
            >
              <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                <Icon className="h-16 w-16 text-primary" />
              </CardHeader>
              <CardContent className="pt-6 flex-grow">
                <CardTitle className="text-xl">
                  {category.title}
                </CardTitle>
                <CardDescription className="mt-2 text-muted-foreground">
                  {category.description}
                </CardDescription>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}


"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BookOpen, PenSquare, Mic, Headphones, Brain, SpellCheck } from "lucide-react";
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
  disabled: boolean;
}

const testCategories: TestCategory[] = [
  {
    id: "reading",
    title: "Reading",
    description: "Manage questions for the reading comprehension test.",
    icon: BookOpen,
    href: "/level-test/manage/reading",
    disabled: false,
  },
  {
    id: "writing",
    title: "Writing",
    description: "Manage questions for the writing evaluation test.",
    icon: PenSquare,
    href: "/level-test/manage/reading", // Pointing to the unified manager
    disabled: false,
  },
    {
    id: "speaking",
    title: "Speaking",
    description: "Test your fluency, pronunciation, and spoken interaction.",
    icon: Mic,
    href: "#",
    disabled: true,
  },
  {
    id: "listening",
    title: "Listening",
    description: "Check your comprehension of spoken English.",
    icon: Headphones,
    href: "#",
    disabled: true,
  },
  {
    id: "vocabulary",
    title: "Vocabulary",
    description: "Measure the range and accuracy of your vocabulary.",
    icon: SpellCheck,
    href: "#",
    disabled: true,
  },
  {
    id: "grammar",
    title: "Grammar",
    description: "Evaluate your knowledge of English grammatical structures.",
    icon: Brain,
    href: "#",
    disabled: true,
  },
];

export default function ManageQuestionsCategoryPage() {
  const router = useRouter();
  const { withLoading } = useLoading();

  const handleCardClick = (href: string) => {
    withLoading(async () => {
      router.push(href);
    });
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Manage Questions</h1>
        <p className="text-muted-foreground">
          Select a test category to add, edit, or delete questions. More tests are coming soon.
        </p>
      </div>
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
              onClick={isClickable ? () => handleCardClick(category.href) : undefined}
            >
              <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                 <Icon className={cn("h-16 w-16", !isClickable ? "text-muted-foreground" : "text-primary")} />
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

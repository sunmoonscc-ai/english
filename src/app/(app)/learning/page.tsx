
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { MessageCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

interface LearningCategory {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  disabled: boolean;
}

const learningCategories: LearningCategory[] = [
  {
    id: "role-play",
    title: "Role-Play",
    description: "Practice real-world conversations with an AI partner.",
    icon: MessageCircle,
    href: "/learning/tests",
    disabled: false,
  },
];

export default function LearningCategoryPage() {
  const router = useRouter();

  const handleCardClick = (href: string) => {
    if (href === "#") return;
    router.push(href);
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Learning</h1>
        <p className="text-muted-foreground">
          Choose an activity to practice and improve your English skills.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
        {learningCategories.map((category) => {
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

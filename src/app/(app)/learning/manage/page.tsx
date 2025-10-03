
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
    title: "Role-Play Scenarios",
    description: "Manage scenarios for conversational role-playing activities.",
    icon: MessageCircle,
    href: "/learning/manage/role-play",
    disabled: false,
  },
];

export default function ManageLearningPage() {
  const router = useRouter();

  const handleCardClick = (href: string) => {
    if (href === "#") return;
    router.push(href);
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Manage Learning</h1>
        <p className="text-muted-foreground">
          Select a category to add, edit, or delete learning content.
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
    </div>
  );
}

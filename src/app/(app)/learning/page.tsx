
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BookOpen, PenSquare, Mic, Headphones, Brain, SpellCheck, MessageCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";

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
        id: "reading",
        title: "Reading",
        description: "Assess your English reading skills with a comprehensive test.",
        icon: BookOpen,
        href: "#",
        disabled: true,
    },
    {
        id: "writing",
        title: "Writing",
        description: "Evaluate your skills in writing clear, structured text.",
        icon: PenSquare,
        href: "/learning/tests/writing",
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
    {
        id: "role-play-writing",
        title: "Role-Play(Writing)",
        description: "Practice real-world conversations with an AI partner.",
        icon: MessageCircle,
        href: "/learning/tests/role-play",
        disabled: false,
    },
    {
        id: "role-play-speaking",
        title: "Role-Play(Speaking)",
        description: "Practice real-world conversations by speaking with an AI partner.",
        icon: Mic,
        href: "/learning/tests/role-play/speaking",
        disabled: false,
    },
    {
        id: "role-play-speaking2",
        title: "Role-Play(Speaking2)",
        description: "Practice real-world conversations by speaking with an AI partner.",
        icon: Mic,
        href: "/learning/tests/role-play/speaking2",
        disabled: false,
    },
];

export default function LearningCategoryPage() {
  const router = useRouter();
  const { user } = useAuth();

  const handleCardClick = (category: LearningCategory) => {
    if (category.disabled) return;
    router.push(category.href);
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
              onClick={isClickable ? () => handleCardClick(category) : undefined}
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


"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";
import { BookOpen, PenSquare, Mic, Headphones, Brain, SpellCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";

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
    description: "Assess your ability to understand written texts.",
    icon: BookOpen,
    href: "/level-test/reading",
    disabled: false,
  },
  {
    id: "writing",
    title: "Writing",
    description: "Evaluate your skills in writing clear, structured text.",
    icon: PenSquare,
    href: "#",
    disabled: true,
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

export default function LevelTestCategoryPage() {
    const { user } = useAuth();
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Level Test</Translatable></h1>
        <p className="text-muted-foreground">
          <Translatable>
            Choose an area to test your English skills. Currently, only the Reading test is available.
          </Translatable>
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
        {testCategories.map((category) => {
          const Icon = category.icon;
          const CardComponent = (
            <Card 
              className={cn(
                "h-full overflow-hidden transition-shadow duration-300 flex flex-col relative",
                category.disabled 
                  ? "bg-muted/50 cursor-not-allowed" 
                  : "hover:shadow-xl"
              )}
            >
              <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                <Icon className={cn("h-16 w-16", category.disabled ? "text-muted-foreground" : "text-primary")} />
              </CardHeader>
              <CardContent className="pt-6 flex-grow">
                  <CardTitle className="text-xl">
                    <Translatable>{category.title}</Translatable>
                  </CardTitle>
                  <CardDescription className="mt-2 text-muted-foreground">
                    <Translatable>{category.description}</Translatable>
                  </CardDescription>
                  {category.id === 'reading' && user?.level && (
                    <Badge className="absolute top-4 right-4 text-lg font-bold p-2">
                        {user.level}
                    </Badge>
                   )}
              </CardContent>
            </Card>
          );

          if (category.disabled) {
            return (
              <div key={category.id} aria-disabled="true">
                {CardComponent}
              </div>
            );
          }
          
          return (
            <Link href={category.href} key={category.id}>
              {CardComponent}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

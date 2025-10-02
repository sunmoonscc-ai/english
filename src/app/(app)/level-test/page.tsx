
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { BookOpen, PenSquare, Mic, Headphones, Brain, SpellCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { useLoading } from "@/contexts/loading-context";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";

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
    title: "Reading Test",
    description: "Assess your English reading skills with a comprehensive test.",
    icon: BookOpen,
    href: "/level-test/reading",
    disabled: false,
  },
  {
    id: "writing",
    title: "Writing Test",
    description: "Evaluate your skills in writing clear, structured text.",
    icon: PenSquare,
    href: "/level-test/writing",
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

export default function LevelTestCategoryPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { showLoading } = useLoading();

  const handleCardClick = async (category: TestCategory) => {
    if (category.disabled) return;
    
    showLoading();

    if (category.id === 'writing' && user?.uid) {
      const writingRetakeApproved = user?.retakeRequests?.writing?.status === 'approved';
      if (!writingRetakeApproved) {
        const submissionsQuery = query(
          collection(db, `users/${user.uid}/writingTests`),
          orderBy('date', 'desc'),
          limit(1)
        );
        const submissionSnapshot = await getDocs(submissionsQuery);
        if (!submissionSnapshot.empty) {
          const latestSubmissionId = submissionSnapshot.docs[0].id;
          router.push(`/level-test/writing/report/${latestSubmissionId}`);
          return;
        }
      }
    }
    
    router.push(category.href);
  };

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Level Test</h1>
        <p className="text-muted-foreground">
          Choose an area to test your English skills. More tests are coming soon.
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
              onClick={isClickable ? () => handleCardClick(category) : undefined}
              aria-disabled={!isClickable}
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
                {category.id === 'reading' && user?.level && (
                  <Badge className="absolute top-4 right-4 text-lg font-bold p-2">
                    {user.level}
                  </Badge>
                )}
                 {category.id === 'writing' && user?.writingScore && (
                    <Badge variant="outline" className="absolute top-4 right-4 text-base font-bold p-2">
                        {user.writingScore.toFixed(1)}
                    </Badge>
                 )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

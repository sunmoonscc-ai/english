
"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { levelTest } from "@/ai/flows/level-test-flow";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from "@/components/translatable";

export default function LevelTestPage() {
  const { user, loading, reloadUser } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [writing, setWriting] = useState("");
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!user) return;
    setIsSubmitting(true);
    try {
      const result = await levelTest({ writing });
      
      const userDocRef = doc(db, "users", user.uid);
      await updateDoc(userDocRef, {
        level: result.level,
      });

      await reloadUser(); // Reload user data to get the new level

      toast({
        title: "Level Test Completed!",
        description: `Your estimated level is ${result.level}.`,
      });

    } catch (error) {
      console.error("Level test submission failed:", error);
      toast({
        variant: "destructive",
        title: "An error occurred",
        description: "Failed to submit your test. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // If user has a level, show the result.
  if (user?.level) {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <Card>
          <CardHeader>
            <CardTitle><Translatable>Your Level Test Result</Translatable></CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-lg"><Translatable>Your estimated English proficiency level is:</Translatable></p>
            <p className="text-4xl font-bold text-primary mt-2">{user.level}</p>
            <p className="text-muted-foreground mt-4">
              <Translatable>This level is based on the Common European Framework of Reference for Languages (CEFR).</Translatable>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // If user has no level, show the test.
  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader>
          <CardTitle><Translatable>English Level Test</Translatable></CardTitle>
          <CardDescription>
            <Translatable>To personalize your learning experience, please write a short paragraph in English about your hobbies or interests. This will help us estimate your proficiency level.</Translatable>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Write about your hobbies here... (e.g., I enjoy playing soccer with my friends on weekends. I also like reading fantasy novels and watching movies.)"
            value={writing}
            onChange={(e) => setWriting(e.target.value)}
            rows={6}
            disabled={isSubmitting}
          />
        </CardContent>
        <CardFooter>
          <Button onClick={handleSubmit} disabled={isSubmitting || !writing.trim()}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Translatable>Submit</Translatable>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

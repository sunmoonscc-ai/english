
"use client";

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from '@/components/ui/textarea';
import { generateWritingAssessment } from '@/ai/flows/generate-writing-assessment-flow';
import type { QuestionWithAnswer } from '@/ai/flows/types';
import { Loader2 } from 'lucide-react';

export default function RolePlayLearningPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [diaryText, setDiaryText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    if (!user) {
        toast({ variant: "destructive", title: "Error", description: "You must be logged in." });
        return;
    }
    if (!diaryText.trim()) {
        toast({ variant: "destructive", title: "Empty Submission", description: "Please write your diary entry before submitting." });
        return;
    }

    setIsSubmitting(true);

    try {
        const mockQuestion: QuestionWithAnswer = {
            id: 'diary-1',
            text: '당신의 어제 일기를 쓰세요. (Write a diary entry about your yesterday.)',
            type: 'essay',
            answer: '', // Model answer is not needed for this type of assessment
            explanation: '',
            order: 1,
            userAnswer: diaryText,
        };

        const assessmentResult = await generateWritingAssessment({ questions: [mockQuestion] });
        
        const finalResult = {
            type: 'role-play',
            title: 'Diary Entry Activity',
            date: Timestamp.now(),
            questions: [mockQuestion],
            answers: { 'diary-1': diaryText }, // Store the answer
            assessment: assessmentResult
        };

        const historyCollectionRef = collection(db, "users", user.uid, "learningHistory");
        const newHistoryDocRef = await addDoc(historyCollectionRef, finalResult);
        
        toast({ title: "Success!", description: "Your diary has been submitted and assessed." });
        router.push(`/learning/tests/role-play/report?historyId=${newHistoryDocRef.id}`);

    } catch (error) {
       console.error("Role-Play submission failed:", error);
       toast({ variant: "destructive", title: "Submission Failed", description: "An error occurred while assessing your entry. Please try again." });
       setIsSubmitting(false);
    }
  }, [user, diaryText, router, toast]);
  
  if (loading || !user) {
    return null;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <Card>
            <CardHeader>
                <CardTitle className="text-3xl">Cafe Role-Play</CardTitle>
                <CardDescription>
                    당신의 어제 일기를 쓰세요. (Write a diary entry about your yesterday.)
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Textarea 
                    value={diaryText}
                    onChange={(e) => setDiaryText(e.target.value)}
                    placeholder="Start writing your diary entry here..."
                    className="h-64 text-base"
                    disabled={isSubmitting}
                />
            </CardContent>
            <CardFooter className="flex-col items-stretch gap-4">
                <Button onClick={handleSubmit} size="lg" disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    {isSubmitting ? 'Assessing...' : '제출 (Submit)'}
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => router.push('/learning')} disabled={isSubmitting}>
                    Back to Learning
                </Button>
            </CardFooter>
        </Card>
      </div>
    </div>
  );
}

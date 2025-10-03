
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Timer, MessageSquare } from 'lucide-react';
import { generateConversationFeedback } from '@/ai/flows/conversation-feedback-flow';
import type { ConversationTurn } from '@/ai/flows/types';
import { Progress } from "@/components/ui/progress";
import { cn } from '@/lib/utils';

const TIME_LIMIT_SECONDS = 60;
const AI_QUESTIONS = [
    "어서오세요, 어떤 음료를 드릴까요? (Welcome, what can I get for you?)",
    "1달러입니다. 그 외에 다른 것은 필요 없으신가요? ($1. Anything else?)"
];

export default function RolePlayLearningPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [answer1, setAnswer1] = useState("");
  const [answer2, setAnswer2] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SECONDS);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (isSubmitting) return;
    if (timerRef.current) clearInterval(timerRef.current);

    if (isAutoSubmit) {
       toast({ title: "Time's Up!", description: "Submitting your conversation automatically." });
    } else if (!answer1.trim() || !answer2.trim()) {
        toast({ variant: "destructive", title: "Incomplete", description: "Please provide answers for both questions." });
        return;
    }
    
    setIsSubmitting(true);

    try {
        const conversation: ConversationTurn[] = [
            { speaker: 'AI', text: AI_QUESTIONS[0] },
            { speaker: 'User', text: answer1 },
            { speaker: 'AI', text: AI_QUESTIONS[1] },
            { speaker: 'User', text: answer2 },
        ];

        const assessmentResult = await generateConversationFeedback({ conversation });
        
        const finalResult = {
            type: 'role-play',
            title: 'Cafe Role-Play Activity',
            date: Timestamp.now(),
            conversation,
            assessment: assessmentResult,
        };

        const historyCollectionRef = collection(db, "users", user!.uid, "learningHistory");
        const newHistoryDocRef = await addDoc(historyCollectionRef, finalResult);
        
        toast({ title: "Success!", description: "Your conversation has been submitted and assessed." });
        router.push(`/learning/tests/role-play/report?historyId=${newHistoryDocRef.id}`);

    } catch (error) {
       console.error("Role-Play submission failed:", error);
       toast({ variant: "destructive", title: "Submission Failed", description: "An error occurred while assessing your entry. Please try again." });
       setIsSubmitting(false);
    }
  }, [user, answer1, answer2, router, toast, isSubmitting]);

  useEffect(() => {
    if (user) {
        timerRef.current = setInterval(() => {
            setTimeLeft(prevTime => {
                if (prevTime <= 1) {
                    if(timerRef.current) clearInterval(timerRef.current);
                    handleSubmit(true);
                    return 0;
                }
                return prevTime - 1;
            });
        }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [user, handleSubmit]);
  
  if (loading || !user) {
    return null;
  }
  
  const timeProgress = (timeLeft / TIME_LIMIT_SECONDS) * 100;
  const getTimeTextColor = () => {
    if (timeLeft <= TIME_LIMIT_SECONDS * 0.1) return "text-red-500";
    if (timeLeft <= TIME_LIMIT_SECONDS * 0.3) return "text-orange-500";
    return "text-green-500";
  };


  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-6">
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center mb-2">
                    <CardTitle className="text-2xl">Cafe Role-Play</CardTitle>
                    <div className={cn("flex items-center gap-2 font-bold text-lg", getTimeTextColor())}>
                        <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                        <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                    </div>
                </div>
                <Progress value={timeProgress} className="h-2" indicatorClassName={cn(timeLeft <= TIME_LIMIT_SECONDS * 0.1 ? "bg-red-500" : timeLeft <= TIME_LIMIT_SECONDS * 0.3 ? "bg-orange-500" : "bg-green-500")} />
                 <CardDescription className="mt-2">
                    Answer the barista's questions.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-2">
                    <div className="flex gap-3">
                        <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                            <MessageSquare className="h-5 w-5"/>
                        </div>
                        <div className="bg-muted p-3 rounded-lg rounded-tl-none">
                            <p className="font-semibold text-primary">Barista</p>
                            <p className="text-muted-foreground">{AI_QUESTIONS[0]}</p>
                        </div>
                    </div>
                    <Textarea 
                        value={answer1}
                        onChange={(e) => setAnswer1(e.target.value)}
                        placeholder="Type your response here..."
                        className="ml-11"
                        disabled={isSubmitting}
                    />
                </div>

                {answer1.trim() && (
                    <div className="space-y-2">
                         <div className="flex gap-3">
                            <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                                <MessageSquare className="h-5 w-5"/>
                            </div>
                            <div className="bg-muted p-3 rounded-lg rounded-tl-none">
                                <p className="font-semibold text-primary">Barista</p>
                                <p className="text-muted-foreground">{AI_QUESTIONS[1]}</p>
                            </div>
                        </div>
                        <Textarea 
                            value={answer2}
                            onChange={(e) => setAnswer2(e.target.value)}
                            placeholder="Type your second response here..."
                            className="ml-11"
                            disabled={isSubmitting}
                        />
                    </div>
                )}
            </CardContent>
            <CardFooter className="flex-col items-stretch gap-4">
                <Button onClick={() => handleSubmit(false)} size="lg" disabled={isSubmitting || !answer1.trim() || !answer2.trim()}>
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

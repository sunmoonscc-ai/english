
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
import { Loader2, Timer, MessageSquare, ArrowUp, Send } from 'lucide-react';
import { generateConversationFeedback } from '@/ai/flows/conversation-feedback-flow';
import type { ConversationTurn } from '@/ai/flows/types';
import { Progress } from "@/components/ui/progress";
import { cn } from '@/lib/utils';

const TIME_LIMIT_SECONDS = 60;
const AI_QUESTIONS = [
    "어서오세요, 어떤 음료를 드릴까요? (Welcome, what can I get for you?)",
    "1달러입니다. 그 외에 다른 것은 필요 없으신가요? ($1. Anything else?)"
];

const TestIntroduction = ({ onStartTest }: { onStartTest: () => void }) => {
    const router = useRouter();
    return (
        <Card className="text-center">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">Cafe Role-Play</CardTitle>
                <CardDescription>You are about to start a conversation role-play.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    You will have <span className="font-bold">{TIME_LIMIT_SECONDS}</span> seconds to respond to the barista's questions.
                </p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    Start Test
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => router.push('/learning')}>Back to Learning</Button>
            </CardFooter>
        </Card>
    );
};

const ConversationPlayer = () => {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [answers, setAnswers] = useState<string[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SECONDS);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleSubmit = useCallback(async (finalAnswers: string[]) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    if (finalAnswers.length < AI_QUESTIONS.length) {
       toast({ title: "Time's Up!", description: "Submitting your conversation automatically." });
    }
    
    try {
        const conversation: ConversationTurn[] = AI_QUESTIONS.flatMap((q, i) => [
            { speaker: 'AI', text: q },
            { speaker: 'User', text: finalAnswers[i] || "" },
        ]);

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
       toast({ variant: "destructive", title: "Submission Failed", description: "An error occurred. Please try again." });
       setIsSubmitting(false); // Allow retry if submission fails
    }
  }, [user, router, toast, isSubmitting]);

  useEffect(() => {
    timerRef.current = setInterval(() => {
        setTimeLeft(prevTime => {
            if (prevTime <= 1) {
                if(timerRef.current) clearInterval(timerRef.current);
                const finalAnswers = [...answers, currentAnswer];
                handleSubmit(finalAnswers);
                return 0;
            }
            return prevTime - 1;
        });
    }, 1000);
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [answers, currentAnswer, handleSubmit]);

  const handleSendAnswer = () => {
    if (!currentAnswer.trim() || isSubmitting) return;

    const newAnswers = [...answers, currentAnswer];
    setAnswers(newAnswers);
    setCurrentAnswer("");

    if (currentStep < AI_QUESTIONS.length) {
        setCurrentStep(currentStep + 1);
    } else {
        handleSubmit(newAnswers);
    }
  };
  
  const timeProgress = (timeLeft / TIME_LIMIT_SECONDS) * 100;
  const getTimeTextColor = () => {
    if (timeLeft <= TIME_LIMIT_SECONDS * 0.1) return "text-red-500";
    if (timeLeft <= TIME_LIMIT_SECONDS * 0.3) return "text-orange-500";
    return "text-green-500";
  };


  return (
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
            {answers.map((ans, index) => (
                <div key={index} className="space-y-4">
                    <div className="flex gap-3">
                        <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                            <MessageSquare className="h-5 w-5"/>
                        </div>
                        <div className="bg-muted p-3 rounded-lg rounded-tl-none">
                            <p className="font-semibold text-primary">Barista</p>
                            <p className="text-muted-foreground">{AI_QUESTIONS[index]}</p>
                        </div>
                    </div>
                     <div className="flex justify-end">
                        <div className="bg-background border p-3 rounded-lg rounded-br-none max-w-[80%]">
                             <p className="font-semibold">You</p>
                            <p className="text-muted-foreground">{ans}</p>
                        </div>
                     </div>
                </div>
            ))}

            {currentStep <= AI_QUESTIONS.length && (
                 <div className="flex gap-3">
                    <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                        <MessageSquare className="h-5 w-5"/>
                    </div>
                    <div className="bg-muted p-3 rounded-lg rounded-tl-none">
                        <p className="font-semibold text-primary">Barista</p>
                        <p className="text-muted-foreground">{AI_QUESTIONS[currentStep - 1]}</p>
                    </div>
                </div>
            )}
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-2">
             {currentStep <= AI_QUESTIONS.length && (
                <div className="flex w-full items-center space-x-2">
                    <Textarea 
                        value={currentAnswer}
                        onChange={(e) => setCurrentAnswer(e.target.value)}
                        placeholder="Type your response here..."
                        className="flex-1"
                        disabled={isSubmitting}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSendAnswer();
                            }
                        }}
                    />
                     <Button type="button" size="icon" onClick={handleSendAnswer} disabled={!currentAnswer.trim() || isSubmitting}>
                        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        <span className="sr-only">Send</span>
                    </Button>
                </div>
             )}
             <Button variant="ghost" size="sm" onClick={() => router.push('/learning')} disabled={isSubmitting}>
                Back to Learning
            </Button>
        </CardFooter>
    </Card>
  );
}


export default function RolePlayLearningPage() {
  const { user, loading } = useAuth();
  const [view, setView] = useState<'intro' | 'testing'>('intro');

  if (loading || !user) {
    return null;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-6">
        {view === 'intro' ? (
          <TestIntroduction onStartTest={() => setView('testing')} />
        ) : (
          <ConversationPlayer />
        )}
      </div>
    </div>
  );
}

    
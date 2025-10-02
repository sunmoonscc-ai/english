
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, setDoc, query, orderBy, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Timer } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useLoading } from '@/contexts/loading-context';

export interface Question {
  id: string;
  passage?: string;
  text: string;
  type: 'short-answer' | 'essay';
  answer: string;
  explanation: string;
  order: number;
}

const TIME_LIMIT_SECONDS = 600; // 10 minutes for writing test

const TestIntroduction = ({ onStartTest, totalQuestions, timeLimit }: { onStartTest: () => void, totalQuestions: number, timeLimit: number }) => {
    return (
        <Card className="text-center">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">Writing Level Test</CardTitle>
                <CardDescription>You are about to start the English writing skill test.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    The test consists of <span className="font-bold">{totalQuestions}</span> questions and you will have <span className="font-bold">{Math.floor(timeLimit / 60)}</span> minutes to complete it.
                </p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    Start Test
                </Button>
            </CardFooter>
        </Card>
    );
};

const TestTaker = ({ questions, onTestComplete, timeLimit }: {
  questions: Question[];
  onTestComplete: (result: { answers: Record<string, string>; date: Date }) => Promise<void>;
  timeLimit: number;
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const { toast } = useToast();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    const testResultData = {
        answers,
        date: new Date(),
    };
    
    await onTestComplete(testResultData);
    setIsSubmitting(false);

  }, [isSubmitting, answers, onTestComplete]);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft(prevTime => {
        if (prevTime <= 1) {
          if(timerRef.current) clearInterval(timerRef.current);
          toast({
            title: "Time's Up!",
            description: "Submitting your test automatically."
          });
          handleSubmit();
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [handleSubmit, toast]);

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const currentQuestion = questions[currentQuestionIndex];
  
  const timeProgress = (timeLeft / timeLimit) * 100;
  const getTimeProgressColor = () => {
    if (timeLeft <= 60) return "bg-red-500";
    if (timeLeft <= 120) return "bg-orange-500";
    return "bg-green-500";
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center mb-2">
            <CardTitle>Writing Level Test</CardTitle>
            <div className={cn("flex items-center gap-2 font-bold text-lg", timeLeft <= 60 ? 'text-red-500' : timeLeft <= 120 ? 'text-orange-500' : 'text-green-500')}>
                <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
            </div>
        </div>
        <Progress value={timeProgress} className="h-2" indicatorClassName={getTimeProgressColor()} />
        <CardDescription className="mt-2">
          Question {currentQuestionIndex + 1} of {questions.length}
        </CardDescription>
      </CardHeader>
      <CardContent className="min-h-[350px]">
        {currentQuestion.passage && (
          <div className="mb-4 p-4 border rounded-md bg-muted text-muted-foreground">
            <p className="whitespace-pre-wrap">{currentQuestion.passage}</p>
          </div>
        )}
        <p className="text-lg font-semibold mb-4">{currentQuestion.order}. {currentQuestion.text}</p>
        
        <Textarea 
            value={answers[currentQuestion.id] || ''}
            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
            placeholder="Type your answer here..."
            className="h-64"
        />
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={handlePrev} disabled={currentQuestionIndex === 0}>
          Previous
        </Button>
        {currentQuestionIndex < questions.length - 1 ? (
          <Button onClick={handleNext}>Next</Button>
        ) : (
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Submit
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};

const TestResultViewer = () => {
    const router = useRouter();
    return (
        <Card className="text-center">
            <CardHeader>
                <CardTitle>Submission Received</CardTitle>
                <CardDescription>Your writing test has been submitted for evaluation.</CardDescription>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">Your instructor will review your answers and provide feedback soon. Please check your Learning History later.</p>
            </CardContent>
            <CardFooter className="justify-center">
                 <Button onClick={() => router.push('/level-test')}>Back to Level Tests</Button>
            </CardFooter>
        </Card>
    )
}

export default function WritingLevelTestPage() {
  const { user, reloadUser } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [view, setView] = useState<'loading' | 'intro' | 'testing' | 'results' | 'no_questions'>('loading');
  const { toast } = useToast();
  const { withLoading } = useLoading();
  const router = useRouter();
  
  useEffect(() => {
    if (!user) return;

    const fetchQuestions = async () => {
      try {
        const q = query(collection(db, "writingTestQuestions"), orderBy("order"));
        const querySnapshot = await getDocs(q);
        const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
        
        if (fetchedQuestions.length === 0) {
            setView('no_questions');
            return;
        }

        setQuestions(fetchedQuestions);
        // This is a temporary logic. In a real app, you'd check if the user *already* has a submitted writing test.
        setView('intro');

      } catch (error) {
        toast({ variant: "destructive", title: "Error", description: "Could not load test questions." });
        setView('no_questions');
      }
    };
    
    withLoading(fetchQuestions);

  }, [user, toast, withLoading]);

  const handleTestComplete = useCallback(async (testResultData: any) => {
    if (!user) return;

    await withLoading(async () => {
       try {
            const docRef = doc(db, `users/${user.uid}/writingTests`, `test_${Date.now()}`);
            await setDoc(docRef, {
                ...testResultData,
                questions,
                submittedAt: Timestamp.now()
            });
            await reloadUser();
            setView('results');
            toast({
               title: "Submission Successful",
               description: "Your writing test has been submitted.",
           });
       } catch (error) {
           console.error("Writing test submission failed:", error);
           toast({
               variant: "destructive",
               title: "Submission Failed",
               description: "Failed to submit your test. Please try again.",
           });
       }
    });
  }, [user, reloadUser, toast, withLoading, questions]);

  if (view === 'loading' || !user) {
    return null; 
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        
        {view === 'no_questions' && (
             <Card className="text-center">
                <CardHeader>
                    <CardTitle>Test Unavailable</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground">The writing test is not available at the moment. Please check back later.</p>
                     {(user.job === 'teacher' || user.email === 'admin@gmail.com') && (
                        <Button className="mt-4" onClick={() => router.push('/level-test/manage/writing')}>
                            Manage Questions
                        </Button>
                     )}
                </CardContent>
            </Card>
        )}

        {view === 'intro' && (
            <TestIntroduction
                onStartTest={() => setView('testing')}
                totalQuestions={questions.length}
                timeLimit={TIME_LIMIT_SECONDS}
            />
        )}

        {view === 'testing' && (
            <TestTaker 
                questions={questions} 
                onTestComplete={handleTestComplete} 
                timeLimit={TIME_LIMIT_SECONDS}
            />
        )}

        {view === 'results' && <TestResultViewer />}

      </div>
    </div>
  );
}

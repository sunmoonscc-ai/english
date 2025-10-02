
"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, orderBy, getDoc, Timestamp, addDoc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle, XCircle, Download, BrainCircuit, AlertTriangle, ArrowLeft, Send, Timer, PlusCircle, MinusCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { useLoading } from '@/contexts/loading-context';
import { Textarea } from '@/components/ui/textarea';
import type { Question } from '../reading/page';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";


const TIME_LIMIT_SECONDS = 60; 

const TestIntroduction = ({ onStartTest, totalQuestions, timeLimit }: { onStartTest: () => void, totalQuestions: number, timeLimit: number }) => {
    return (
        <Card className="text-center">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">Writing Test</CardTitle>
                <CardDescription>You are about to start the English Writing test.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    The test consists of <span className="font-bold">{totalQuestions}</span> questions and you will have <span className="font-bold">{timeLimit}</span> seconds to complete it.
                </p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    Start Test
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => window.history.back()}>Back to Tests</Button>
            </CardFooter>
        </Card>
    );
};

const TestTaker = ({ questions, onTestComplete, timeLimit }: {
  questions: Question[];
  onTestComplete: (result: { answers: Record<string, string>; }) => Promise<void>;
  timeLimit: number;
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const { toast } = useToast();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    if (isAutoSubmit) {
       toast({
        title: "Time's Up!",
        description: "Submitting your test automatically."
      });
    }

    const testResultData = {
        answers,
        date: new Date(),
    };
    
    await onTestComplete(testResultData);
    setIsSubmitting(false);

  }, [isSubmitting, answers, onTestComplete, toast]);

  useEffect(() => {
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

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [handleSubmit]);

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
    if (timeLeft <= 20) return "bg-red-500";
    if (timeLeft <= 40) return "bg-orange-500";
    return "bg-green-500";
  };

  const renderQuestionInput = () => {
    switch(currentQuestion.type) {
        case 'multiple-choice':
            return (
                <RadioGroup
                    value={answers[currentQuestion.id] || ''}
                    onValueChange={(value) => handleAnswerChange(currentQuestion.id, value)}
                    className="space-y-2"
                >
                    {currentQuestion.options?.map((opt) => (
                    <div key={opt.id} className="flex items-center space-x-2">
                        <RadioGroupItem value={opt.id} id={`${currentQuestion.id}-${opt.id}`} />
                        <Label htmlFor={`${currentQuestion.id}-${opt.id}`} className="text-base font-normal">({opt.id}) {opt.text}</Label>
                    </div>
                    ))}
                </RadioGroup>
            );
        case 'short-answer':
            return (
                <Input 
                    value={answers[currentQuestion.id] || ''}
                    onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                    placeholder="Type your answer here..."
                />
            );
        case 'essay':
             return (
                <Tabs defaultValue={currentQuestion.essayPrompts?.[0].type} className="w-full">
                  <TabsList>
                    {currentQuestion.essayPrompts?.map(prompt => (
                      <TabsTrigger key={prompt.type} value={prompt.type}>{prompt.type}</TabsTrigger>
                    ))}
                  </TabsList>
                  {currentQuestion.essayPrompts?.map(prompt => (
                     <TabsContent key={prompt.type} value={prompt.type}>
                       <Card>
                         <CardHeader>
                           <CardDescription>{prompt.prompt}</CardDescription>
                         </CardHeader>
                         <CardContent>
                            <Textarea 
                                value={answers[currentQuestion.id] || ''}
                                onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                                placeholder="Type your essay here..."
                                className="h-48"
                            />
                         </CardContent>
                       </Card>
                     </TabsContent>
                  ))}
                </Tabs>
            );
        default:
            return null;
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center mb-2">
            <CardTitle>Writing Test</CardTitle>
            <div className={cn("flex items-center gap-2 font-bold text-lg", timeLeft <= 20 ? 'text-red-500' : timeLeft <= 40 ? 'text-orange-500' : 'text-green-500')}>
                <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
            </div>
        </div>
        <Progress value={timeProgress} className="h-2" indicatorClassName={getTimeProgressColor()} />
        <CardDescription className="mt-2">
          Question {currentQuestionIndex + 1} of {questions.length}
        </CardDescription>
      </CardHeader>
      <CardContent className="min-h-[300px]">
        {currentQuestion.passage && (
          <div className="mb-4 p-4 border rounded-md bg-muted text-muted-foreground">
            <p className="whitespace-pre-wrap">{currentQuestion.passage}</p>
          </div>
        )}
        <p className="text-lg font-semibold mb-4">{currentQuestion.order}. {currentQuestion.text}</p>
        
        {renderQuestionInput()}

      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={handlePrev} disabled={currentQuestionIndex === 0}>
          Previous
        </Button>
        {currentQuestionIndex < questions.length - 1 ? (
          <Button onClick={handleNext}>Next</Button>
        ) : (
          <Button onClick={() => handleSubmit(false)} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Submit
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};

enum View {
  Loading = 'loading',
  Intro = 'intro',
  Testing = 'testing',
  Finished = 'finished',
  NoQuestions = 'no_questions'
}


export default function WritingLevelTestPage() {
  const { user, loading, reloadUser } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [view, setView] = useState<View>(View.Loading);
  const { toast } = useToast();
  const { withLoading } = useLoading();
  
  const questionsCollection = "writingTestQuestions";

  useEffect(() => {
    if (loading || !user) return;

    const fetchAndDetermineView = async () => {
        try {
            const q = query(collection(db, questionsCollection), orderBy("order"));
            const querySnapshot = await getDocs(q);
            const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
            setQuestions(fetchedQuestions);
            
            if (fetchedQuestions.length === 0) {
                setView(View.NoQuestions);
                return;
            }

            setView(View.Intro);

        } catch (error) {
            toast({ variant: "destructive", title: "Error", description: "Could not load test questions." });
            setView(View.NoQuestions);
        }
    };
    
    withLoading(fetchAndDetermineView);

  }, [user, loading, withLoading, toast]);

  const handleTestComplete = useCallback(async (testResultData: any) => {
    if (!user) return;
    await withLoading(async () => {
       try {
            await addDoc(collection(db, `users/${user.uid}/writingTests`), testResultData);
            await reloadUser();
            setView(View.Finished);
       } catch (error) {
           console.error("Writing test submission failed:", error);
           toast({
               variant: "destructive",
               title: "Submission Failed",
               description: "Failed to submit your test. Please try again.",
           });
       }
    });
  }, [user, reloadUser, toast, withLoading]);

  if (view === View.Loading || !user) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        
        {view === View.NoQuestions && (
             <Card className="text-center">
                <CardHeader>
                    <CardTitle>Test Unavailable</CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground">The writing test is not available at the moment. Please check back later.</p>
                     {(user.job === 'teacher' || user.email === 'admin@gmail.com') ? (
                        <Button className="mt-4" onClick={() => router.push('/level-test/manage/writing')}>
                            Manage Questions
                        </Button>
                     ) : (
                        <Button className="mt-4" onClick={() => router.push('/level-test')}>Back to Tests</Button>
                     )}
                </CardContent>
            </Card>
        )}

        {view === View.Intro && (
            <TestIntroduction
                onStartTest={() => setView(View.Testing)}
                totalQuestions={questions.length}
                timeLimit={TIME_LIMIT_SECONDS}
            />
        )}

        {view === View.Testing && (
            <TestTaker 
                questions={questions} 
                onTestComplete={handleTestComplete}
                timeLimit={TIME_LIMIT_SECONDS}
            />
        )}

        {view === View.Finished && (
            <Card className="text-center">
                <CardHeader>
                    <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
                    <CardTitle>Test Submitted!</CardTitle>
                </CardHeader>
                <CardContent>
                    <p>Your writing test has been submitted successfully.</p>
                    <p className="text-muted-foreground">Your teacher will review it soon.</p>
                </CardContent>
                 <CardFooter className="justify-center">
                    <Button onClick={() => router.push('/learning-history')}>View History</Button>
                 </CardFooter>
            </Card>
        )}
      </div>
    </div>
  );
}

    
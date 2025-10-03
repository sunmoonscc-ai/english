
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy, setDoc, doc, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Timer } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import type { Question } from '../reading/page';
import { generateWritingAssessment } from '@/ai/flows/generate-writing-assessment-flow';
import type { QuestionWithAnswer } from '@/ai/flows/types';

const TIME_LIMIT_SECONDS = 60 * 20;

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
                    The test consists of <span className="font-bold">{totalQuestions}</span> questions and you will have <span className="font-bold">{Math.floor(timeLimit / 60)}</span> minutes to complete it.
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
  onTestComplete: (result: { answers: Record<string, string>; questions: Question[], selectedEssayPrompts: Record<string, string> }) => Promise<void>;
  timeLimit: number;
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedEssayPrompts, setSelectedEssayPrompts] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const { toast } = useToast();
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const router = useRouter();

  const handleSubmit = useCallback(async (isAutoSubmit = false) => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (Object.keys(answers).length === 0) {
      toast({
        variant: "destructive",
        title: isAutoSubmit ? "Time's Up!" : "Test Not Submitted",
        description: "No answers were provided. Returning to the test list.",
      });
      router.push('/level-test');
      return;
    }

    if (isAutoSubmit) {
       toast({
        title: "Time's Up!",
        description: "Submitting your test automatically."
      });
    }
    
    const testResultData = {
        answers,
        questions,
        selectedEssayPrompts,
        date: Timestamp.now(),
    };
    await onTestComplete(testResultData);

  }, [answers, onTestComplete, toast, questions, selectedEssayPrompts, router]);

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
  
  const handleEssayPromptSelection = (questionId: string, promptType: string) => {
    setSelectedEssayPrompts(prev => ({ ...prev, [questionId]: promptType }));
  };


  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const currentQuestion = questions[currentQuestionIndex];
  
  if (!currentQuestion) {
    return null;
  }

  const timeProgress = (timeLeft / timeLimit) * 100;
  const getTimeTextColor = () => {
    if (timeLeft <= timeLimit * 0.1) return "text-red-500";
    if (timeLeft <= timeLimit * 0.3) return "text-orange-500";
    return "text-green-500";
  };
  
  const nonEmptyEssayPrompts = currentQuestion.essayPrompts?.filter(p => p.type && p.prompt) || [];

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
            if (nonEmptyEssayPrompts.length === 0) return null;
            return (
                <div className="space-y-4">
                    <RadioGroup
                        value={selectedEssayPrompts[currentQuestion.id]}
                        onValueChange={(value) => handleEssayPromptSelection(currentQuestion.id, value)}
                        className="space-y-3"
                    >
                        {nonEmptyEssayPrompts.map(prompt => (
                            <Label key={prompt.type} htmlFor={`${currentQuestion.id}-${prompt.type}`} className="flex items-start space-x-3 rounded-md border p-4 cursor-pointer hover:bg-accent has-[:checked]:bg-accent has-[:checked]:border-primary">
                                 <RadioGroupItem value={prompt.type} id={`${currentQuestion.id}-${prompt.type}`} className="mt-1" />
                                 <div>
                                    <p className="font-semibold">{prompt.type}</p>
                                    <p className="text-sm text-muted-foreground">{prompt.prompt}</p>
                                 </div>
                            </Label>
                        ))}
                    </RadioGroup>

                    {selectedEssayPrompts[currentQuestion.id] && (
                        <Textarea 
                            value={answers[currentQuestion.id] || ''}
                            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                            placeholder="Type your essay here..."
                            className="h-48"
                        />
                    )}
                </div>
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
            <div className={cn("flex items-center gap-2 font-bold text-lg", getTimeTextColor())}>
                <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
            </div>
        </div>
        <Progress value={timeProgress} className="h-2" indicatorClassName={cn(timeLeft <= timeLimit * 0.1 ? "bg-red-500" : timeLeft <= timeLimit * 0.3 ? "bg-orange-500" : "bg-green-500")} />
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
        <div className="flex gap-2">
            {currentQuestionIndex > 0 && (
                <Button variant="outline" onClick={() => setCurrentQuestionIndex(p => p - 1)}>
                    Previous
                </Button>
            )}
            {currentQuestionIndex < questions.length - 1 ? (
              <Button onClick={handleNext}>Next</Button>
            ) : (
              <Button onClick={() => handleSubmit(false)}>
                  Submit
              </Button>
            )}
        </div>
        
        {currentQuestionIndex < questions.length - 1 && (
            <Button variant="destructive" onClick={() => handleSubmit(false)}>
                Finish Test
            </Button>
        )}
      </CardFooter>
    </Card>
  );
};

export default function WritingLevelTestPage() {
  const { user, loading, reloadUser } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [showIntro, setShowIntro] = useState(true);

  const questionsCollection = "writingTestQuestions";
  
  useEffect(() => {
    if (loading || !user) return;
    
    // If user has taken the test and retake is not approved, redirect to report
    const writingRetakeApproved = user.retakeRequests?.writing?.status === 'approved';
    if (user.writingTest && !writingRetakeApproved) {
      router.replace('/level-test/writing/report');
      return;
    }

    const fetchQuestions = async () => {
        const q = query(collection(db, questionsCollection), orderBy("order"));
        const querySnapshot = await getDocs(q);
        const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));

        if (fetchedQuestions.length > 0) {
            setQuestions(fetchedQuestions);
        }
        setIsReady(true);
    };

    fetchQuestions();
  }, [user, loading, router]);


  const handleTestComplete = useCallback(async (testResultData: any) => {
    if (!user) return;
    try {
        const questionsWithAnswers: QuestionWithAnswer[] = testResultData.questions.map((q: any) => ({
            ...q,
            userAnswer: testResultData.answers[q.id] || "",
        }));

        const assessmentResult = await generateWritingAssessment({ questions: questionsWithAnswers });
        
        const finalResult = {
            ...testResultData,
            assessment: assessmentResult
        };

        const userDocRef = doc(db, "users", user.uid);
        await setDoc(userDocRef, {
            writingTest: finalResult,
            writingCefrLevel: assessmentResult.cefrLevel,
            retakeRequests: {
                ...(user.retakeRequests || {}),
                writing: {
                    status: 'none',
                    date: Timestamp.now()
                }
            },
        }, { merge: true });
        
        await reloadUser();
        router.push(`/level-test/writing/report`);

    } catch (error) {
       console.error("Writing test submission failed:", error);
    }
  }, [user, router, reloadUser]);
  
  if (loading || !user || !isReady) {
    return null;
  }

  if (questions.length === 0) {
    return (
        <div className="container mx-auto p-4 md:p-8">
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
                    {!((user.job === 'teacher' || user.email === 'admin@gmail.com')) && (
                        <Button className="mt-4" onClick={() => router.push('/level-test')}>Back to Tests</Button>
                    )}
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        {showIntro ? (
           <TestIntroduction
              onStartTest={() => setShowIntro(false)}
              totalQuestions={questions.length}
              timeLimit={TIME_LIMIT_SECONDS}
          />
        ) : (
          <TestTaker 
              questions={questions} 
              onTestComplete={handleTestComplete}
              timeLimit={TIME_LIMIT_SECONDS}
          />
        )}
      </div>
    </div>
  );
}

    
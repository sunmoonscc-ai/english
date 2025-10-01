
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, orderBy } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle, XCircle, Download, BrainCircuit, AlertTriangle, ArrowLeft } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from '@/components/translatable';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export interface Question {
  id: string;
  passage?: string;
  text: string;
  type: 'multiple-choice' | 'short-answer';
  options: { id: string, text: string }[];
  answer: string;
  explanation: string;
  order: number;
}

const TestTaker = ({ questions, onTestComplete, user, reloadUser }: {
  questions: Question[];
  onTestComplete: (result: { answers: Record<string, string>; score: number; level: string; }) => void;
  user: User;
  reloadUser: () => Promise<void>;
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const getLevelFromScore = (score: number, total: number): string => {
    if (total === 0) return 'A1';
    const percentage = (score / total) * 100;
    if (percentage < 40) return 'A1';
    if (percentage < 60) return 'A2';
    if (percentage < 80) return 'B1';
    return 'B2';
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    let score = 0;
    questions.forEach(q => {
      const userAnswer = (answers[q.id] || "").trim();
      const correctAnswer = (q.answer || "").trim();
      if (userAnswer.toLowerCase() === correctAnswer.toLowerCase()) {
        score++;
      }
    });

    const level = getLevelFromScore(score, questions.length);

    try {
      if (user) {
        const userDocRef = doc(db, "users", user.uid);
        const testResultData = {
            answers,
            date: new Date(),
            score,
            level
        };
        await updateDoc(userDocRef, {
          level,
          levelTest: testResultData,
        });
        await reloadUser();
        onTestComplete({ answers, score, level });
      }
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
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle><Translatable>Level Test</Translatable></CardTitle>
        <Progress value={progress} className="mt-2" />
        <CardDescription>
          Question {currentQuestionIndex + 1} of {questions.length}
        </CardDescription>
      </CardHeader>
      <CardContent className="min-h-[300px]">
        {currentQuestion.passage && (
          <div className="mb-4 p-4 border rounded-md bg-muted text-muted-foreground">
            <p className="whitespace-pre-wrap">{currentQuestion.passage}</p>
          </div>
        )}
        <p className="text-lg font-semibold mb-4">{currentQuestion.text}</p>
        
        {currentQuestion.type === 'multiple-choice' ? (
          <RadioGroup
            value={answers[currentQuestion.id] || ''}
            onValueChange={(value) => handleAnswerChange(currentQuestion.id, value)}
            className="space-y-2"
          >
            {currentQuestion.options.map((opt, index) => (
              <div key={opt.id} className="flex items-center space-x-2">
                <RadioGroupItem value={opt.id} id={`${currentQuestion.id}-${opt.id}`} />
                <Label htmlFor={`${currentQuestion.id}-${opt.id}`} className="text-base font-normal">({index + 1}) {opt.text}</Label>
              </div>
            ))}
          </RadioGroup>
        ) : (
          <Input 
            value={answers[currentQuestion.id] || ''}
            onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
            placeholder="Type your answer here..."
          />
        )}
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

const TestResultViewer = ({ user, questions, onRetake }: { user: User, questions: Question[], onRetake: () => void }) => {
    const reportRef = useRef<HTMLDivElement>(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const router = useRouter();

    const { level, levelTest } = user;
    const { answers, score } = levelTest || {};

    if (!level || !levelTest || !answers) {
        return (
            <Card className="text-center">
                <CardHeader>
                    <AlertTriangle className="mx-auto h-16 w-16 text-destructive" />
                    <CardTitle><Translatable>Result Not Found</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                    <p><Translatable>Could not find your test results. Please try taking the test again.</Translatable></p>
                </CardContent>
                <CardFooter className="flex justify-center">
                    <Button onClick={onRetake}><Translatable>Take the Test</Translatable></Button>
                </CardFooter>
            </Card>
        );
    }
    
    const handleDownload = async () => {
        if (!reportRef.current) return;
        setIsDownloading(true);
        try {
            const canvas = await html2canvas(reportRef.current, { scale: 2, backgroundColor: null });
            const doc = new jsPDF({
                orientation: 'p',
                unit: 'px',
                format: [canvas.width, canvas.height],
            });
            doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
            doc.save('level-test-report.pdf');
        } catch (error) {
            console.error("Error generating PDF:", error);
        } finally {
            setIsDownloading(false);
        }
    };
    
    const getOptionText = (question: Question, optionId: string) => {
        const option = question.options.find(opt => opt.id === optionId);
        return option ? option.text : 'N/A';
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between print:hidden">
                <h1 className="text-3xl font-bold tracking-tight"><Translatable>Level Test Results</Translatable></h1>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => router.push('/learning-history')}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        <Translatable>Back</Translatable>
                    </Button>
                    <Button onClick={handleDownload} disabled={isDownloading}>
                        {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Download className="mr-2 h-4 w-4" />}
                        <Translatable>Download</Translatable>
                    </Button>
                </div>
            </div>

            <div ref={reportRef} className="space-y-6 print:p-4">
                 <Card className="print:shadow-none print:border-none">
                    <CardHeader className="text-center">
                        <BrainCircuit className="mx-auto h-16 w-16 text-primary" />
                        <CardTitle className="text-3xl"><Translatable>Test Completed!</Translatable></CardTitle>
                    </CardHeader>
                    <CardContent className="text-center">
                        <p className="text-muted-foreground"><Translatable>Your Score</Translatable></p>
                        <p className="text-5xl font-bold text-primary">{score} / {questions.length}</p>
                        <p className="text-muted-foreground mt-4"><Translatable>Your Estimated Level</Translatable></p>
                        <p className="text-4xl font-bold text-primary mt-1">{level}</p>
                    </CardContent>
                </Card>

                <Card className="print:shadow-none print:border-none">
                    <CardHeader>
                        <CardTitle><Translatable>Detailed Review</Translatable></CardTitle>
                        <CardDescription><Translatable>Review each question and your answers.</Translatable></CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {questions.map((q, index) => {
                            const userAnswer = answers[q.id];
                            const isCorrect = userAnswer?.toLowerCase() === q.answer.toLowerCase();
                            
                            return (
                                <div key={q.id}>
                                    <div className="flex items-start gap-4">
                                        {isCorrect ? <CheckCircle className="h-5 w-5 text-green-500 mt-1 shrink-0" /> : <XCircle className="h-5 w-5 text-red-500 mt-1 shrink-0" />}
                                        <div className="flex-1">
                                            <p className="font-semibold">{q.order}. {q.text}</p>
                                            {q.passage && <p className="text-sm text-muted-foreground mt-2 p-2 bg-muted rounded-md whitespace-pre-wrap">{q.passage}</p>}
                                            <div className="mt-2 space-y-1 text-sm">
                                                <p><span className="font-medium"><Translatable>Your Answer</Translatable>:</span> <span className={isCorrect ? 'text-green-600' : 'text-red-600'}>{q.type === 'multiple-choice' ? getOptionText(q, userAnswer) : userAnswer}</span></p>
                                                <p><span className="font-medium"><Translatable>Correct Answer</Translatable>:</span> <span className="text-green-600">{q.type === 'multiple-choice' ? getOptionText(q, q.answer) : q.answer}</span></p>
                                                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-md">
                                                    <p className="font-bold text-blue-800"><Translatable>Explanation</Translatable></p>
                                                    <p className="text-blue-700 whitespace-pre-wrap">{q.explanation}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    {index < questions.length - 1 && <Separator className="my-6" />}
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
};


const TeacherView = () => {
  const router = useRouter();
  return (
    <Card>
      <CardHeader>
        <CardTitle><Translatable>Students' Level Test Results</Translatable></CardTitle>
        <CardDescription><Translatable>You can view individual student results via the Learning History page.</Translatable></CardDescription>
      </CardHeader>
      <CardFooter>
        <Button onClick={() => router.push('/level-test/manage')}><Translatable>Manage Questions</Translatable></Button>
      </CardFooter>
    </Card>
  );
};


export default function LevelTestPage() {
  const { user, loading, reloadUser } = useAuth();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);
  const [view, setView] = useState<'loading' | 'testing' | 'results' | 'no_questions' | 'teacher'>('loading');
  const { toast } = useToast();

  const fetchQuestions = useCallback(async () => {
    try {
      const q = query(collection(db, "levelTestQuestions"), orderBy("order"));
      const querySnapshot = await getDocs(q);
      const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
      setQuestions(fetchedQuestions);
      if (fetchedQuestions.length === 0) {
          return [];
      }
      return fetchedQuestions;
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "Could not load test questions." });
      return [];
    }
  }, [toast]);

  useEffect(() => {
    if (loading || !user) return;

    if (user.job === 'teacher') {
        setView('teacher');
        setIsLoadingQuestions(false);
        return;
    }

    // Student flow
    fetchQuestions().then(fetchedQuestions => {
        if (fetchedQuestions.length === 0) {
            setView('no_questions');
        } else if (user.level) {
            setView('results');
        } else {
            setView('testing');
        }
        setIsLoadingQuestions(false);
    });
  }, [user, loading, fetchQuestions]);

  const handleTestComplete = useCallback(async (result: { answers: Record<string, string>; score: number; level: string; }) => {
    await reloadUser();
    setView('results');
  }, [reloadUser]);

  const handleRetake = () => {
      setView('testing');
  };
  
  if (view === 'loading' || isLoadingQuestions) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user) return null;
  
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';


  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-4xl mx-auto space-y-6">
        {view === 'teacher' && <TeacherView />}
        
        {view === 'no_questions' && (
             <Card className="text-center">
                <CardHeader>
                    <CardTitle><Translatable>Test Unavailable</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground"><Translatable>The level test is not available at the moment. Please check back later.</Translatable></p>
                </CardContent>
            </Card>
        )}
        
        {user.job === 'student' && !isAdmin && (
            <>
                {view === 'testing' && questions.length > 0 && (
                    <TestTaker questions={questions} onTestComplete={handleTestComplete} user={user} reloadUser={reloadUser} />
                )}
                {view === 'results' && questions.length > 0 && user.levelTest && (
                    <TestResultViewer user={user} questions={questions} onRetake={handleRetake} />
                )}
            </>
        )}

        {isAdmin && user.job === 'student' && (
             <Card className="text-center">
                <CardHeader>
                    <CardTitle><Translatable>Admin Account</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground"><Translatable>Admin accounts cannot take the level test. Please use a student account.</Translatable></p>
                </CardContent>
             </Card>
        )}
      </div>
    </div>
  );
}

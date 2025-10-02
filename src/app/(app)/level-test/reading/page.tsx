
"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, orderBy, getDoc, deleteField, Timestamp, addDoc } from "firebase/firestore";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";


export interface Question {
  id: string;
  passage?: string;
  text: string;
  type: 'multiple-choice' | 'short-answer' | 'essay';
  options?: { id: string, text: string }[];
  essayPrompts?: { type: string, prompt: string }[];
  answer: string;
  explanation: string;
  order: number;
}

const TIME_LIMIT_SECONDS = 60 * 20; // 20 minutes

const TestIntroduction = ({ onStartTest, totalQuestions, timeLimit }: { onStartTest: () => void, totalQuestions: number, timeLimit: number }) => {
    return (
        <Card className="text-center">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">Reading Test</CardTitle>
                <CardDescription>You are about to start the English Reading test.</CardDescription>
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

const TestTaker = ({ questions, onTestComplete, user, timeLimit }: {
  questions: Question[];
  onTestComplete: (result: { answers: Record<string, string>; score: number; level: string; }) => Promise<void>;
  user: User;
  timeLimit: number;
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const { toast } = useToast();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const getLevelFromScore = (score: number, total: number): string => {
    const multipleChoiceQuestions = questions.filter(q => q.type === 'multiple-choice');
    const totalMc = multipleChoiceQuestions.length;
    if (totalMc === 0) return 'A1';
    
    let mcScore = 0;
    multipleChoiceQuestions.forEach(q => {
        const userAnswer = (answers[q.id] || "").trim();
        const correctAnswer = (q.answer || "").trim();
        if(userAnswer.toLowerCase() === correctAnswer.toLowerCase()) {
            mcScore++;
        }
    });

    const percentage = (mcScore / totalMc) * 100;
    if (percentage < 40) return 'A1';
    if (percentage < 60) return 'A2';
    if (percentage < 80) return 'B1';
    return 'B2';
  };
  
  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

    const level = getLevelFromScore(0, questions.length); // Score is calculated within getLevelFromScore
    const testResultData = {
        answers,
        date: new Date(),
        score: 0, // Score is now relative to MC questions, so we don't store a simple total score
        level,
    };
    
    await onTestComplete(testResultData);
    setIsSubmitting(false);

  }, [isSubmitting, questions, answers, onTestComplete]);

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
            <CardTitle>Reading Test</CardTitle>
            <div className={cn("flex items-center gap-2 font-bold text-lg", timeLeft <= 60 ? 'text-red-500' : timeLeft <= 120 ? 'text-orange-500' : 'text-green-500')}>
                <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
            </div>
        </div>
        <Progress value={timeProgress} className="h-2 [&>div]:bg-green-500" indicatorClassName={getTimeProgressColor()} />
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
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Submit
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};

const TestResultViewer = ({ user, questions, onRetakeRequest }: { user: User, questions: Question[], onRetakeRequest?: () => Promise<void> }) => {
    const reportRef = useRef<HTMLDivElement>(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isRequesting, setIsRequesting] = useState(false);
    const [expandedExplanations, setExpandedExplanations] = useState<Set<string>>(new Set());
    const router = useRouter();
    const { toast } = useToast();
    const { withLoading } = useLoading();

    const { level, levelTest, retakeRequestStatus, displayName } = user;
    const { answers } = levelTest || {};
    
    const { score, total } = useMemo(() => {
        const mcQuestions = questions.filter(q => q.type === 'multiple-choice');
        const totalMc = mcQuestions.length;
        if (totalMc === 0) return { score: 0, total: 0 };
        
        let correctAnswers = 0;
        mcQuestions.forEach(q => {
            if (answers && (answers[q.id] || "").toLowerCase() === (q.answer || "").toLowerCase()) {
                correctAnswers++;
            }
        });
        return { score: correctAnswers, total: totalMc };
    }, [questions, answers]);


    const handleToggleExplanation = (questionId: string) => {
        setExpandedExplanations(prev => {
            const newSet = new Set(prev);
            if (newSet.has(questionId)) {
                newSet.delete(questionId);
            } else {
                newSet.add(questionId);
            }
            return newSet;
        });
    };

    if (!level || !levelTest || !answers) {
        return (
            <Card className="text-center">
                <CardHeader>
                    <AlertTriangle className="mx-auto h-16 w-16 text-destructive" />
                    <CardTitle>Result Not Found</CardTitle>
                </CardHeader>
                <CardContent>
                    <p>Could not find your test results. Please try taking the test again.</p>
                </CardContent>
                 <CardFooter className="justify-center">
                    <Button onClick={() => router.push('/level-test')}>Back to Tests</Button>
                 </CardFooter>
            </Card>
        );
    }
    
    const handleDownload = async () => {
        if (!reportRef.current) return;
        
        await withLoading(async () => {
            setIsDownloading(true);
            try {
                const canvas = await html2canvas(reportRef.current, { scale: 2 });
                const imgData = canvas.toDataURL('image/png');
                
                const now = new Date();
                const fileName = `${format(now, 'yyyyMMdd_HHmm')}_${displayName || 'user'}.pdf`;

                const pdf = new jsPDF({
                    orientation: 'p',
                    unit: 'px',
                    format: [canvas.width, canvas.height],
                });
                pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
                pdf.save(fileName);
            } catch (error) {
                console.error("Error generating PDF:", error);
                 toast({
                    variant: "destructive",
                    title: "Download Failed",
                    description: "Could not generate the PDF report."
                });
            } finally {
                setIsDownloading(false);
            }
        });
    };
    
    const getOptionText = (question: Question, optionId: string) => {
        if (!optionId) return <span className="text-gray-500 italic">Not answered</span>;
        if (question.type !== 'multiple-choice' || !question.options) return optionId;
        const option = question.options.find(opt => opt.id === optionId);
        return option ? `(${option.id}) ${option.text}` : 'N/A';
    };

    const handleRetakeRequest = async () => {
      if (!onRetakeRequest) return;
      await withLoading(async () => {
        setIsRequesting(true);
        try {
          await onRetakeRequest();
          toast({
            title: "Request Sent",
            description: "Your request to retake the test has been sent to the administrator."
          });
        } catch (error) {
          toast({
            variant: "destructive",
            title: "Error",
            description: "Failed to send your request. Please try again."
          });
          console.error("Error sending retake request: ", error);
        } finally {
          setIsRequesting(false);
        }
      });
    };

    const renderFooter = () => {
      if (!onRetakeRequest) return null;

      switch(retakeRequestStatus) {
        case 'pending':
          return <p className="text-sm text-muted-foreground">Your request to retake the test is pending approval.</p>;
        case 'declined':
          return (
            <div className='flex flex-col items-center gap-2'>
              <p className="text-sm text-destructive">Your retake request was declined.</p>
              <Button onClick={handleRetakeRequest} disabled={isRequesting}>
                {isRequesting ? <Loader2 className='mr-2 h-4 w-4 animate-spin' /> : <Send className='mr-2 h-4 w-4' />}
                Request Again
              </Button>
            </div>
          );
        default: // 'none', 'approved', or undefined
          return (
            <Button onClick={handleRetakeRequest} disabled={isRequesting}>
              {isRequesting ? <Loader2 className='mr-2 h-4 w-4 animate-spin' /> : <Send className='mr-2 h-4 w-4' />}
              Request Retake
            </Button>
          );
      }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between print:hidden">
                <h1 className="text-3xl font-bold tracking-tight">Test Results</h1>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => router.push('/level-test')}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Back to List
                    </Button>
                    <Button onClick={handleDownload} disabled={isDownloading}>
                        {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Download className="mr-2 h-4 w-4" />}
                        Download
                    </Button>
                </div>
            </div>

            <div ref={reportRef} className="space-y-6 print:p-4">
                 <Card className="print:shadow-none print:border-none">
                    <CardHeader className="text-center">
                        <BrainCircuit className="mx-auto h-16 w-16 text-primary" />
                        <CardTitle className="text-3xl">Test Completed!</CardTitle>
                    </CardHeader>
                    <CardContent className="text-center">
                        <p className="text-muted-foreground">Your Estimated Level</p>
                        <p className="text-5xl font-bold text-primary">{level}</p>
                        <p className="text-muted-foreground mt-4">Multiple Choice Score</p>
                        <p className="text-2xl font-bold text-primary/70 mt-1">{score} / {total}</p>
                    </CardContent>
                    <CardFooter className="justify-center">
                        {renderFooter()}
                    </CardFooter>
                </Card>

                <Card className="print:shadow-none print:border-none">
                    <CardHeader>
                        <CardTitle>Detailed Review</CardTitle>
                        <CardDescription>Review each question and your answers.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {questions.map((q, index) => {
                            const userAnswer = answers[q.id];
                            const isCorrect = q.type === 'multiple-choice' && userAnswer?.trim().toLowerCase() === q.answer.trim().toLowerCase();
                            const isExpanded = expandedExplanations.has(q.id);
                            
                            const renderAnswer = () => {
                                if (q.type === 'multiple-choice') {
                                    return <span className={isCorrect ? 'text-green-600' : 'text-red-600'}>{getOptionText(q, userAnswer)}</span>;
                                }
                                if (!userAnswer) {
                                    return <span className="text-gray-500 italic">Not answered</span>
                                }
                                return <span className="text-gray-800 whitespace-pre-wrap">{userAnswer}</span>
                            }

                            const renderCorrectAnswer = () => {
                                if (q.type === 'multiple-choice') {
                                     return <p><span className="font-medium">Correct Answer:</span> <span className="text-green-600">{getOptionText(q, q.answer)}</span></p>
                                }
                                if (q.type === 'short-answer') {
                                    return <p><span className="font-medium">Correct Answer:</span> <span className="text-green-600">{q.answer}</span></p>
                                }
                                return null; // No "correct" answer for essays
                            }

                            return (
                                <div key={q.id}>
                                    <div className="flex items-start gap-4">
                                        {q.type === 'multiple-choice' ? (
                                            isCorrect ? <CheckCircle className="h-5 w-5 text-green-500 mt-1 shrink-0" /> : <XCircle className="h-5 w-5 text-red-500 mt-1 shrink-0" />
                                        ) : (
                                            <div className="h-5 w-5 mt-1 shrink-0" /> // Placeholder for alignment
                                        )}
                                        <div className="flex-1">
                                            <p className="font-semibold">{q.order}. {q.text}</p>
                                            {q.passage && <p className="text-sm text-muted-foreground mt-2 p-2 bg-muted rounded-md whitespace-pre-wrap">{q.passage}</p>}
                                            <div className="mt-2 space-y-1 text-sm">
                                                <p><span className="font-medium">Your Answer:</span> {renderAnswer()}</p>
                                                {renderCorrectAnswer()}
                                                <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-md">
                                                    <div className="flex items-center justify-between cursor-pointer" onClick={() => handleToggleExplanation(q.id)}>
                                                        <p className="font-bold text-blue-800">Explanation</p>
                                                        <Button variant="ghost" size="icon" className="h-6 w-6 text-blue-800">
                                                            {isExpanded ? <MinusCircle className="h-5 w-5" /> : <PlusCircle className="h-5 w-5" />}
                                                        </Button>
                                                    </div>
                                                    {isExpanded && (
                                                        <p className="text-blue-700 whitespace-pre-wrap mt-2">{q.explanation}</p>
                                                    )}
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

export default function ReadingLevelTestPage() {
  const { user, loading, reloadUser } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [view, setView] = useState<'loading' | 'intro' | 'testing' | 'results' | 'no_questions'>('loading');
  const [targetUser, setTargetUser] = useState<User | null>(null);
  const { toast } = useToast();
  const { withLoading } = useLoading();
  
  const studentId = searchParams.get('studentId');
  const questionsCollection = "levelTestQuestions";

  useEffect(() => {
    if (loading || !user) return;

    const fetchAndDetermineView = async () => {
        let userForView: User | null = null;
        if (studentId) {
            // Admin/Teacher is viewing a student's results
            try {
                const userDoc = await getDoc(doc(db, "users", studentId));
                if (userDoc.exists()) {
                    userForView = { ...userDoc.data(), uid: userDoc.id } as User;
                } else {
                    toast({ variant: 'destructive', title: 'Error', description: 'Student not found.' });
                    router.push('/dashboard');
                    return;
                }
            } catch {
                toast({ variant: 'destructive', title: 'Error', description: 'Failed to load student data.' });
                router.push('/dashboard');
                return;
            }
        } else {
            // User is viewing their own test/results
            userForView = user;
        }
        
        setTargetUser(userForView);

        try {
            const q = query(collection(db, questionsCollection), orderBy("order"));
            const querySnapshot = await getDocs(q);
            const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
            setQuestions(fetchedQuestions);
            
            if (fetchedQuestions.length === 0) {
                setView('no_questions');
                return;
            }

            if (userForView.levelTest && userForView.retakeRequestStatus !== 'approved') {
                setView('results');
            } else {
                if ((user.job === 'teacher' || user.email === 'admin@gmail.com') && !studentId) {
                     setView('no_questions'); // Teachers/Admins can't take the test themselves
                } else {
                    setView('intro');
                }
            }
        } catch (error) {
            toast({ variant: "destructive", title: "Error", description: "Could not load test questions." });
            setView('no_questions');
        }
    };
    
    withLoading(fetchAndDetermineView);

  }, [user, loading, studentId, toast, router, withLoading]);

  const handleTestComplete = useCallback(async (testResultData: any) => {
    if (!user) return;
    await withLoading(async () => {
       try {
            const userDocRef = doc(db, "users", user.uid);
            await updateDoc(userDocRef, {
                level: testResultData.level,
                levelTest: testResultData,
                retakeRequestStatus: 'none',
            });
            await reloadUser();
            setView('results');
       } catch (error) {
           console.error("Level test submission failed:", error);
           toast({
               variant: "destructive",
               title: "Submission Failed",
               description: "Failed to submit your test. Please try again.",
           });
       }
    });
  }, [user, reloadUser, toast, withLoading]);

  const handleRetakeRequest = useCallback(async () => {
      if (!user?.uid) return;
      const userDocRef = doc(db, "users", user.uid);
      await updateDoc(userDocRef, {
        retakeRequestStatus: 'pending',
        retakeRequestDate: Timestamp.now(),
      });
      await reloadUser();
  }, [user, reloadUser]);

  if (view === 'loading' || !user) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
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
                    <p className="text-muted-foreground">The reading test is not available at the moment. Please check back later.</p>
                     {(user.job === 'teacher' || user.email === 'admin@gmail.com') && !studentId && (
                        <Button className="mt-4" onClick={() => router.push('/level-test/manage/reading')}>
                            Manage Questions
                        </Button>
                     )}
                     {!((user.job === 'teacher' || user.email === 'admin@gmail.com') && !studentId) && (
                        <Button className="mt-4" onClick={() => router.push('/level-test')}>Back to Tests</Button>
                     )}
                </CardContent>
            </Card>
        )}

        {view === 'intro' && !studentId && (
            <TestIntroduction
                onStartTest={() => setView('testing')}
                totalQuestions={questions.length}
                timeLimit={TIME_LIMIT_SECONDS}
            />
        )}

        {view === 'testing' && !studentId &&(
            <TestTaker 
                questions={questions} 
                onTestComplete={handleTestComplete} 
                user={user} 
                timeLimit={TIME_LIMIT_SECONDS}
            />
        )}

        {view === 'results' && targetUser && (
            <TestResultViewer 
                user={targetUser} 
                questions={questions} 
                onRetakeRequest={studentId ? undefined : handleRetakeRequest}
            />
        )}

      </div>
    </div>
  );
}

    

"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, setDoc, query, orderBy, where, updateDoc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2, XCircle, BookOpen, User as UserIcon, BrainCircuit, ArrowLeft, RotateCcw, Download, Printer } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from '@/components/translatable';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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

interface TestTakerProps {
  questions: Question[];
  onTestComplete: (result: { answers: Record<string, string>, score: number, level: string }) => void;
  user: User;
  reloadUser: () => Promise<void>;
}

const TestTaker = ({ questions, onTestComplete, user, reloadUser }: TestTakerProps) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30); // 30 seconds
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  
  const getLevelFromScore = (score: number, total: number): string => {
    if (total === 0) return 'A1';
    const percentage = (score / total) * 100;
    if (percentage < 40) return 'A1';
    if (percentage < 60) return 'A2';
    if (percentage < 80) return 'B1';
    return 'B2';
  };

  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    if (timerRef.current) clearInterval(timerRef.current);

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
        await updateDoc(userDocRef, {
          level,
          levelTest: {
            answers,
            date: new Date(),
            score,
          }
        });
      }
      
      onTestComplete({ answers, score, level });
      await reloadUser();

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
  }, [isSubmitting, questions, answers, user, onTestComplete, reloadUser, toast]);


  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          handleSubmit();
          return 0;
        }
        return prev - 1;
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
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;
  
  const getTimerColor = () => {
    if (timeLeft <= 10) return 'text-red-500';
    if (timeLeft <= 20) return 'text-orange-500';
    return 'text-green-500';
  };
  
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center mb-4">
          <CardTitle><Translatable>Level Test</Translatable></CardTitle>
          <div className={`text-lg font-bold ${getTimerColor()}`}>
            Time Left: {formatTime(timeLeft)}
          </div>
        </div>
        <Progress value={progress} />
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


interface TestResultViewerProps {
  userForResults: User;
  answers: Record<string, string>;
  score: number;
  level: string;
  questions: Question[];
  onBack: () => void;
  onRetake: () => void;
  isAdmin: boolean;
}

const TestResultViewer = ({ userForResults, answers, score, level, questions, onBack, onRetake, isAdmin }: TestResultViewerProps) => {
  const reportRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (!reportRef.current) return;
    setIsDownloading(true);

    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        onclone: (document) => {
          // Find all cards within the cloned document and remove shadows/borders
          const cards = document.querySelectorAll('.print-card-adjust');
          cards.forEach(card => {
            (card as HTMLElement).style.boxShadow = 'none';
            (card as HTMLElement).style.border = 'none';
          });
        }
      });
      const imgData = canvas.toDataURL('image/png');

      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'px',
        format: [canvas.width, canvas.height],
      });

      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save('report.pdf');
    } catch (error) {
      console.error("Error generating PDF:", error);
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  }

  return (
    <div className="space-y-6">
       <div className="flex justify-end items-center gap-2 print:hidden">
         <Button variant="outline" onClick={onBack}><ArrowLeft className="mr-2"/> Back</Button>
         {!isAdmin && <Button onClick={onRetake}><RotateCcw className="mr-2"/> Retake Test</Button>}
         <Button onClick={handleDownload} disabled={isDownloading}>
            {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Download className="mr-2 h-4 w-4" />}
            Download
         </Button>
         <Button variant="outline" onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" />
            Print
        </Button>
      </div>

      <div ref={reportRef} className="space-y-6">
        <Card className="print-card-adjust">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                  <CardTitle className="text-3xl"><Translatable>Test Result</Translatable></CardTitle>
                  <CardDescription><Translatable>Here is your performance summary.</Translatable></CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg text-muted-foreground"><Translatable>Your Score</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-4xl font-bold">{score} / {questions.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg text-muted-foreground"><Translatable>Estimated Level</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-4xl font-bold text-primary">{level}</p>
                </CardContent>
              </Card>
               <Card>
                <CardHeader>
                  <CardTitle className="text-lg text-muted-foreground"><Translatable>Your Name</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold truncate">{userForResults.displayName}</p>
                </CardContent>
              </Card>
            </div>
          </CardContent>
        </Card>

        <Card className="print-card-adjust">
          <CardHeader>
              <CardTitle><Translatable>Detailed Review</Translatable></CardTitle>
              <CardDescription><Translatable>Review each question to understand your mistakes.</Translatable></CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
              {questions.map((q) => {
                  const userAnswer = (answers[q.id] || "").trim().toLowerCase();
                  const isCorrect = userAnswer === (q.answer || "").trim().toLowerCase();

                  return (
                      <div key={q.id}>
                          {q.passage && (
                              <div className="mb-4 p-4 border rounded-md bg-muted text-muted-foreground">
                                  <p className="whitespace-pre-wrap">{q.passage}</p>
                              </div>
                          )}
                          <div className="flex items-start gap-4">
                              <div className={`mt-1 ${isCorrect ? 'text-green-500' : 'text-red-500'}`}>
                                  {isCorrect ? <CheckCircle2 /> : <XCircle />}
                              </div>
                              <div className="flex-1">
                                  <p className="font-semibold text-lg">{q.order}. {q.text}</p>
                                  {q.type === 'multiple-choice' ? (
                                      <div className="space-y-2 mt-2">
                                          {q.options.map((opt, index) => {
                                              const isUserChoice = userAnswer === opt.id.toLowerCase();
                                              const isAnswer = q.answer.toLowerCase() === opt.id.toLowerCase();
                                              let stateClass = "";
                                              if (isUserChoice && !isCorrect) stateClass = "text-red-600 font-bold";
                                              else if (isAnswer) stateClass = "text-green-600 font-bold";
                                              
                                              return (
                                                  <div key={opt.id} className={`flex items-center space-x-2 ${stateClass}`}>
                                                      {isAnswer ? <CheckCircle2 className="h-4 w-4" /> : isUserChoice ? <XCircle className="h-4 w-4" /> : <div className="w-4 h-4" />}
                                                      <span>({index + 1}) {opt.text}</span>
                                                  </div>
                                              )
                                          })}
                                      </div>
                                  ) : (
                                      <div className="space-y-2 text-sm mt-2">
                                          <div className={`flex items-center gap-2 ${isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                                              {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                                              <div><span className="font-bold">Your Answer:</span> {userAnswer || <span className="italic">No answer</span>}</div>
                                          </div>
                                          {!isCorrect && (
                                              <div className="flex items-center gap-2 text-green-600">
                                                  <CheckCircle2 className="h-4 w-4" />
                                                  <div><span className="font-bold">Correct Answer:</span> {q.answer}</div>
                                              </div>
                                          )}
                                      </div>
                                  )}
                                  <div className="mt-4 p-4 bg-blue-50 border border-blue-200 text-blue-800 rounded-md">
                                      <h4 className="font-bold flex items-center gap-2"><BookOpen className="h-4 w-4"/><Translatable>Explanation</Translatable></h4>
                                      <p className="mt-2 whitespace-pre-wrap">{q.explanation}</p>
                                  </div>
                              </div>
                          </div>
                      </div>
                  );
              })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const StudentLevelTestView = ({ user, reloadUser }: { user: User, reloadUser: () => Promise<void> }) => {
  const [view, setView] = useState<'initial' | 'testing' | 'results'>('initial');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastTestResult, setLastTestResult] = useState<{ answers: Record<string, string>, score: number, level: string } | null>(null);
  const { toast } = useToast();
  
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  const fetchQuestions = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, "levelTestQuestions"), orderBy("order"));
      const querySnapshot = await getDocs(q);
      const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
      setQuestions(fetchedQuestions);
      if (fetchedQuestions.length === 0 && !isAdmin) {
        toast({
            variant: "destructive",
            title: "No Questions",
            description: "There are no questions for the level test yet."
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not load test questions. Please try again later."
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast, isAdmin]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const handleStartTest = async () => {
    if (questions.length > 0) {
        setLastTestResult(null);
        setView('testing');
    } else {
        toast({
            title: "Cannot Start Test",
            description: "There are no questions available for the test."
        });
    }
  };

  const handleTestComplete = useCallback((result: { answers: Record<string, string>, score: number, level: string }) => {
    setLastTestResult(result);
    setView('results');
  }, []);

  const handleViewLastResult = async () => {
    if (user.levelTest && user.levelTest.answers) {
      setLastTestResult({
        answers: user.levelTest.answers,
        score: user.levelTest.score ?? 0,
        level: user.level ?? 'N/A',
      });
      setView('results');
    }
  };
  
  if (view === 'testing') {
    if (isLoading) return <div className="flex justify-center items-center h-full"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    return <TestTaker questions={questions} onTestComplete={handleTestComplete} user={user} reloadUser={reloadUser} />;
  }

  if (view === 'results' && lastTestResult) {
    return <TestResultViewer 
        userForResults={user} 
        answers={lastTestResult.answers}
        score={lastTestResult.score}
        level={lastTestResult.level}
        questions={questions}
        onBack={() => setView('initial')}
        onRetake={() => {
            setLastTestResult(null);
            setView('initial');
            // setTimeout to ensure state updates before starting
            setTimeout(() => setView('testing'), 50); 
        }}
        isAdmin={isAdmin}
    />;
  }

  return (
    <Card className="text-center">
      <CardHeader>
        <BrainCircuit className="mx-auto h-16 w-16 text-primary" />
        <CardTitle className="text-3xl"><Translatable>English Level Test</Translatable></CardTitle>
        <CardDescription>
          <Translatable>Assess your current English proficiency with our comprehensive test.</Translatable>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">
          <Translatable>The test consists of {questions.length > 0 ? questions.length : 'several'} questions and will help determine your CEFR level.</Translatable>
        </p>
        {user.level && !isAdmin && (
            <div className="mt-4">
                <p><Translatable>Your last recorded level is</Translatable>: <span className="font-bold text-primary text-xl">{user.level}</span></p>
            </div>
        )}
        {isAdmin && (
            <p className="mt-4 font-semibold text-destructive"><Translatable>Admin accounts cannot take the level test.</Translatable></p>
        )}
      </CardContent>
      <CardFooter className="flex-col gap-4">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="lg" disabled={isLoading || questions.length === 0 || isAdmin}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                <Translatable>Start New Test</Translatable>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle><Translatable>Are you sure you want to start a new test?</Translatable></AlertDialogTitle>
              <AlertDialogDescription>
                <Translatable>Starting a new test will overwrite your previous level test results.</Translatable>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel><Translatable>Cancel</Translatable></AlertDialogCancel>
              <AlertDialogAction onClick={handleStartTest}><Translatable>Continue</Translatable></AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {user.levelTest && !isAdmin && (
            <Button variant="secondary" onClick={handleViewLastResult}><Translatable>View Last Result</Translatable></Button>
        )}
      </CardFooter>
    </Card>
  );
};


const TeacherView = () => {
    const [students, setStudents] = useState<User[]>([]);
    const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    const fetchData = useCallback(async () => {
      setLoading(true);
      try {
        // Fetch students
        const studentQuery = query(collection(db, "users"), where("job", "==", "student"));
        const studentSnapshot = await getDocs(studentQuery);
        const studentList = studentSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                uid: doc.id,
            } as User;
        }).sort((a,b) => (a.displayName || "").localeCompare(b.displayName || ""));
        setStudents(studentList);

        // Fetch questions
        const questionQuery = query(collection(db, "levelTestQuestions"), orderBy("order"));
        const questionSnapshot = await getDocs(questionQuery);
        const questionList = questionSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
        setQuestions(questionList);

      } catch (error) {
        console.error("Error fetching data for teacher view:", error);
      } finally {
        setLoading(false);
      }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    if (loading) {
        return <div className="flex justify-center items-center h-full"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    if (selectedStudent && selectedStudent.levelTest) {
        return <TestResultViewer 
            userForResults={selectedStudent} 
            answers={selectedStudent.levelTest.answers}
            score={selectedStudent.levelTest.score || 0}
            level={selectedStudent.level || 'N/A'}
            questions={questions}
            onBack={() => setSelectedStudent(null)}
            onRetake={() => alert("Teachers cannot retake tests for students.")}
            isAdmin={true} // Teachers viewing results are in an admin-like capacity
        />;
    }

    return (
        <Card>
            <CardHeader className="flex flex-row justify-between items-center">
                <div>
                    <CardTitle><Translatable>Students' Level Test Results</Translatable></CardTitle>
                    <CardDescription><Translatable>View the test results of your students.</Translatable></CardDescription>
                </div>
                <Button onClick={() => router.push('/level-test/manage')}><Translatable>Manage Questions</Translatable></Button>
            </CardHeader>
            <CardContent>
                {students.length > 0 ? (
                    <ul className="space-y-2">
                        {students.map(student => (
                            <li key={student.uid} className="flex justify-between items-center p-3 border rounded-lg">
                                <div className="flex items-center gap-4">
                                    <UserIcon />
                                    <div>
                                        <p className="font-semibold">{student.displayName}</p>
                                        <p className="text-sm text-muted-foreground">{student.email}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                     <div className="text-center">
                                        <p className="font-bold text-lg text-primary">{student.level || 'N/A'}</p>
                                        <p className="text-xs text-muted-foreground"><Translatable>Level</Translatable></p>
                                    </div>
                                    <div className="text-center">
                                        <p className="font-bold text-lg">{student.levelTest?.score ?? '-'}</p>
                                        <p className="text-xs text-muted-foreground"><Translatable>Score</Translatable></p>
                                    </div>
                                    <Button variant="outline" size="sm" onClick={() => setSelectedStudent(student)} disabled={!student.levelTest}>
                                        <Translatable>View Details</Translatable>
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-center text-muted-foreground"><Translatable>No students found.</Translatable></p>
                )}
            </CardContent>
        </Card>
    );
};

const PageView = ({ user }: { user: User }) => {
  const { reloadUser } = useAuth();
  
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  // Admin and Teacher both see the TeacherView (student list)
  if (user.job === 'teacher') {
    return <TeacherView />;
  }
  
  // Students and Admins see the test-taking view (admin is disabled)
  return <StudentLevelTestView user={user} reloadUser={reloadUser} />;
}

export default function LevelTestPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user) {
    // This case should ideally not be hit due to layout's protection
    router.replace('/login');
    return null;
  }
  
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  return (
    <div className="container mx-auto p-4 md:p-8">
       <div className="space-y-4 print:hidden">
         <h1 className="text-3xl font-bold tracking-tight">
            <Translatable>
              {user.job === 'teacher' ? "Student Results" : "Level Test"}
            </Translatable>
         </h1>
         <p className="text-muted-foreground">
           <Translatable>
            {user.job === 'teacher' 
             ? "Review your students' level test performance."
             : "Assess your current English proficiency with our comprehensive test."
            }
           </Translatable>
         </p>
       </div>
      <div className="mt-6 flex justify-center">
        <div className="w-full max-w-4xl space-y-6">
            <PageView user={user} />
        </div>
      </div>
    </div>
  );
}

    
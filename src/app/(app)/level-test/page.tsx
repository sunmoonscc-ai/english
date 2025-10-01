

"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle, Trash2, ArrowLeft, BookOpenCheck, PencilLine, Mic, Ear, SpellCheck, BookText, Edit, Clock } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { doc, setDoc, collection, query, getDocs, deleteField, orderBy, Timestamp, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from "@/components/translatable";
import { User } from "@/components/auth-provider";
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
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";


export interface Question {
    id: string;
    passage?: string;
    text: string;
    type: 'multiple-choice' | 'short-answer';
    options: { id: string; text: string }[];
    answer: string;
    explanation: string;
    order: number;
}

const testCategories = [
    {
        id: 'reading',
        title: 'Reading',
        description: 'Test your reading comprehension and understanding.',
        icon: BookOpenCheck,
        disabled: false,
    },
    {
        id: 'writing',
        title: 'Writing',
        description: 'Assess your writing skills and grammar.',
        icon: PencilLine,
        disabled: true,
    },
    {
        id: 'speaking',
        title: 'Speaking',
        description: 'Evaluate your pronunciation and fluency.',
        icon: Mic,
        disabled: true,
    },
    {
        id: 'listening',
        title: 'Listening',
        description: 'Check your ability to understand spoken English.',
        icon: Ear,
        disabled: true,
    },
    {
        id: 'grammar',
        title: 'Grammar',
        description: 'Test your knowledge of English grammar rules.',
        icon: SpellCheck,
        disabled: true,
    },
    {
        id: 'vocabulary',
        title: 'Vocabulary',
        description: 'Assess your knowledge of English words and phrases.',
        icon: BookText,
        disabled: true,
    },
];

const getLevelFromScore = (score: number, total: number) => {
    if (total === 0) return 'A1'; // Avoid division by zero
    const percentage = (score / total) * 100;
    if (percentage < 40) return 'A1';
    if (percentage < 60) return 'A2';
    if (percentage < 80) return 'B1';
    return 'B2';
};

const TestTaker = ({ 
    questions, 
    onTestComplete, 
    onBack 
}: { 
    questions: Question[]; 
    onTestComplete: (result: {answers: Record<string, string>, score: number, level: string}) => void; 
    onBack: () => void; 
}) => {
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();
    const { user, reloadUser } = useAuth();
    const [timeLeft, setTimeLeft] = useState(60);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    const handleSubmit = useCallback(async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        if (timerRef.current) clearInterval(timerRef.current);

        try {
            let score = 0;
            questions.forEach(q => {
                const userAnswer = answers[q.id];
                if (userAnswer && userAnswer.trim() === q.answer.trim()) {
                    score++;
                }
            });

            const level = getLevelFromScore(score, questions.length);

            if (user) {
                const userDocRef = doc(db, "users", user.uid);
                await setDoc(userDocRef, { 
                  level,
                  levelTest: {
                    answers,
                    date: new Date(),
                    score,
                  }
                }, { merge: true });
            }

            toast({
                title: "Level Test Completed!",
                description: `Your score is ${score}/${questions.length}. Your estimated level is ${level}.`,
            });
            await reloadUser();
            onTestComplete({answers, score, level});
        } catch (error) {
            console.error("Level test submission failed:", error);
            toast({
                variant: "destructive",
                title: "An error occurred",
                description: "Failed to submit your test. Please try again.",
            });
            setIsSubmitting(false);
        }
    }, [answers, onTestComplete, toast, user, reloadUser, isSubmitting, questions]);

    useEffect(() => {
        timerRef.current = setInterval(() => {
            setTimeLeft(prevTime => {
                if (prevTime <= 1) {
                    if(timerRef.current) clearInterval(timerRef.current);
                    handleSubmit();
                    return 0;
                }
                return prevTime - 1;
            });
        }, 1000);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [handleSubmit]);

    const handleAnswerChange = (questionId: string, value: string) => {
        setAnswers(prev => ({ ...prev, [questionId]: value }));
    };

    return (
        <Card>
             <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle><Translatable>Reading Level Test</Translatable></CardTitle>
                    <CardDescription><Translatable>The test is in progress.</Translatable></CardDescription>
                </div>
                <div className="flex items-center gap-4">
                     <div className={cn("flex items-center font-semibold text-lg", timeLeft <= 10 && "text-red-500")}>
                        <Clock className="mr-2 h-5 w-5" />
                        <Translatable>Time left</Translatable>: {timeLeft}s
                    </div>
                    <Button variant="ghost" onClick={onBack}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        <Translatable>Back</Translatable>
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="space-y-8">
                {questions.map((q) => (
                    <div key={q.id}>
                        {q.passage && (
                          <div className="mb-4 p-4 border rounded-md bg-muted/50 whitespace-pre-wrap">
                            <p className="text-muted-foreground"><Translatable>{q.passage}</Translatable></p>
                          </div>
                        )}
                        <p className="font-semibold mb-4">{q.order}. <Translatable>{q.text}</Translatable></p>
                        {q.type === 'multiple-choice' ? (
                            <RadioGroup onValueChange={(value) => handleAnswerChange(q.id, value)} value={answers[q.id]} className="space-y-2">
                                {q.options.map(opt => (
                                    <div key={opt.id} className="flex items-center space-x-2">
                                        <RadioGroupItem value={opt.id} id={`q${q.id}-${opt.id}`} />
                                        <Label htmlFor={`q${q.id}-${opt.id}`}>({opt.id}) <Translatable>{opt.text}</Translatable></Label>
                                    </div>
                                ))}
                            </RadioGroup>
                        ) : (
                            <Input 
                                placeholder="Type your answer here..."
                                value={answers[q.id] || ''}
                                onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                            />
                        )}
                    </div>
                ))}
            </CardContent>
            <CardFooter>
                <Button onClick={handleSubmit} disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Translatable>Submit</Translatable>}
                </Button>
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
  onBack?: () => void;
  onRetake?: () => void;
}

const TestResultViewer = ({ userForResults, answers, score, level, questions, onBack, onRetake }: TestResultViewerProps) => {
  const testDate = userForResults.levelTest?.date;
  let formattedDate = "";
  if (testDate) {
    const date = testDate instanceof Timestamp ? testDate.toDate() : new Date(testDate as any);
    formattedDate = format(date, "yyyy.MM.dd_HH:mm");
  }

  return (
    <>
      <div className="space-y-6">
         <div className="flex justify-between items-center mb-4">
            <h1 className="text-3xl font-bold tracking-tight"><Translatable>Level Test Result</Translatable></h1>
             {onBack && (
              <Button variant="ghost" onClick={onBack}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                <Translatable>Back</Translatable>
              </Button>
            )}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              {onBack && !onRetake
                ? <Translatable>{`${userForResults.displayName}'s Level Test Result`}</Translatable>
                : <Translatable>Your Reading Level Test Result</Translatable>}
            </CardTitle>
             {formattedDate && (
              <CardDescription>
                <Translatable>({formattedDate} Submitted)</Translatable>
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <p className="text-lg"><Translatable>The estimated English proficiency level is:</Translatable></p>
            <p className="text-4xl font-bold text-primary mt-2">{level}</p>
            <p className="text-muted-foreground mt-4">
              <Translatable>Score</Translatable>: {score} / {questions.length}
            </p>
          </CardContent>
           {onRetake && (
            <CardFooter>
              <Button onClick={onRetake}><Translatable>Retake Test</Translatable></Button>
            </CardFooter>
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle><Translatable>Test Review</Translatable></CardTitle>
          </CardHeader>
          <CardContent className="space-y-8">
            {questions.map((q) => {
              const userAnswer = answers[q.id];
              const isCorrect = userAnswer ? userAnswer.trim() === q.answer.trim() : false;
              return (
                <div key={q.id}>
                  {q.passage && (
                    <div className="mb-4 p-4 border rounded-md bg-muted/50 whitespace-pre-wrap">
                      <p className="text-muted-foreground">{q.passage}</p>
                    </div>
                  )}
                  <p className="font-semibold mb-2">{q.order}. {q.text}</p>
                   {q.type === 'multiple-choice' ? (
                        <div className="space-y-2">
                        {q.options.map(opt => {
                            const isUserChoice = userAnswer === opt.id;
                            const isAnswer = q.answer === opt.id;
                            let stateClass = "";
                            if (isUserChoice && !isCorrect) stateClass = "text-red-600";
                            if (isAnswer) stateClass = "text-green-600";
                            return (
                                <div key={opt.id} className={`flex items-center space-x-2 ${stateClass}`}>
                                {isAnswer ? <CheckCircle2 className="h-4 w-4" /> : isUserChoice ? <XCircle className="h-4 w-4" /> : <div className="w-4 h-4" />}
                                <span className={`${isAnswer || isUserChoice ? 'font-bold' : ''}`}>({opt.id}) {opt.text}</span>
                                </div>
                            )
                        })}
                        </div>
                   ) : (
                    <div className="space-y-2 text-sm">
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
                  <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                    <p className="font-bold"><Translatable>Explanation</Translatable></p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap"><Translatable>{q.explanation}</Translatable></p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

type TestResult = {
    answers: Record<string, string>;
    score: number;
    level: string;
};

const StudentLevelTestView = () => {
    const { user, reloadUser } = useAuth();
    const [testState, setTestState] = useState<'menu' | 'instructions' | 'taking' | 'results'>('menu');
    const [lastTestResult, setLastTestResult] = useState<TestResult | null>(null);
    const { toast } = useToast();
    const [questions, setQuestions] = useState<Question[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchQuestions = useCallback(async () => {
        setIsLoading(true);
        try {
            const q = query(collection(db, "levelTestQuestions"), orderBy("order"));
            const querySnapshot = await getDocs(q);
            const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
            setQuestions(fetchedQuestions);
        } catch (error) {
            console.error("Error fetching questions:", error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "Could not load test questions."
            });
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        fetchQuestions();
    }, [fetchQuestions]);

    useEffect(() => {
      // This effect runs only once on mount to check for previous results.
      if (user?.levelTest?.answers) {
        const score = user.levelTest.score ?? 0;
        const level = user.level ?? getLevelFromScore(score, questions.length);
        setLastTestResult({
            answers: user.levelTest.answers,
            score: score,
            level: level,
        });
        setTestState('results');
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.uid, questions.length]); // Depend on user.uid to re-run if user logs in.

    const handleTestComplete = async (result: TestResult) => {
        setLastTestResult(result);
        await reloadUser(); 
        setTestState('results');
    };
    
    if (isLoading) {
        return <div className="flex justify-center items-center h-64"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    if (testState === 'results' && user && lastTestResult) {
        return <TestResultViewer 
            userForResults={user} 
            answers={lastTestResult.answers}
            score={lastTestResult.score}
            level={lastTestResult.level}
            questions={questions}
            onRetake={() => setTestState('instructions')}
            onBack={() => setTestState('menu')}
             />
    }
    
    if (testState === 'taking') {
        if (questions.length === 0) {
             return (
                <Card>
                    <CardHeader>
                        <CardTitle><Translatable>Reading Level Test</Translatable></CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p><Translatable>No questions available for the test right now. Please try again later.</Translatable></p>
                         <Button onClick={() => setTestState('menu')} className="mt-4">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            <Translatable>Back to Menu</Translatable>
                        </Button>
                    </CardContent>
                </Card>
             );
        }
        return <TestTaker questions={questions} onTestComplete={handleTestComplete} onBack={() => setTestState('instructions')} />;
    }

    if (testState === 'instructions') {
        return (
            <>
                 <div className="flex justify-between items-center mb-4">
                    <h1 className="text-3xl font-bold tracking-tight"><Translatable>Reading Level Test</Translatable></h1>
                     <Button variant="ghost" onClick={() => setTestState('menu')}>
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        <Translatable>Back</Translatable>
                    </Button>
                </div>
                <Card>
                    <CardHeader>
                        <CardTitle><Translatable>Test Instructions</Translatable></CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="mb-4 text-muted-foreground">
                            <Translatable>A word or phrase is missing in each of the sentences below. Four answer choices are given below each sentence. Select the best answer to complete the sentence. Then mark the letter (A), (B), (C), or (D) on your answer sheet.</Translatable>
                        </p>
                    </CardContent>
                    <CardFooter>
                        <Button onClick={() => setTestState('taking')}>
                            <Translatable>Start Test</Translatable>
                        </Button>
                    </CardFooter>
                </Card>
            </>
        )
    }
    
    const handleCategoryClick = (category: typeof testCategories[0]) => {
        if (category.disabled) {
            toast({
                description: "서비스 예정입니다.",
            });
        } else {
            if (user?.levelTest) {
                setTestState('results');
            } else {
                setTestState('instructions');
            }
        }
    }

    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Level Test</Translatable></h1>
        <p className="text-muted-foreground">
          <Translatable>
            Choose a category to test your English skills.
          </Translatable>
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
            {testCategories.map((category) => {
                const Icon = category.icon;
                const isReadingTest = category.id === 'reading';
                const testTaken = isReadingTest && user?.levelTest;
                const testDate = testTaken && user?.levelTest?.date 
                    ? user.levelTest.date instanceof Timestamp 
                        ? (user.levelTest.date as Timestamp).toDate() 
                        : new Date(user.levelTest.date as any)
                    : null;
                const formattedDate = testDate ? format(testDate, "yyyy.MM.dd") : null;
                const level = testTaken ? user.level : null;

                return (
                    <div key={category.id} onClick={() => handleCategoryClick(category)} className={cn("cursor-pointer", category.disabled && "cursor-not-allowed opacity-50")}>
                        <Card className="h-full overflow-hidden transition-shadow duration-300 hover:shadow-xl flex flex-col">
                            <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                                <Icon className="h-16 w-16 text-primary" />
                                {testTaken && (
                                    <div className="absolute top-2 right-2 bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded">
                                        LV. {level}
                                    </div>
                                )}
                            </CardHeader>
                            <CardContent className="pt-6 flex-grow flex flex-col">
                                <CardTitle className="text-xl">
                                    <Translatable>{category.title}</Translatable>
                                </CardTitle>
                                <CardDescription className="mt-2 text-muted-foreground flex-grow">
                                    <Translatable>{category.description}</Translatable>
                                </CardDescription>
                                {testTaken && formattedDate && (
                                    <p className="text-xs text-muted-foreground mt-4 pt-4 border-t">
                                        <Translatable>Taken on</Translatable>: {formattedDate}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )
            })}
        </div>
      </div>
    );
};

interface Student extends User {
  id: string;
}

const TeacherView = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const { user } = useAuth();

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch students
      const studentQuery = query(collection(db, "users"), where("job", "==", "student"));
      const studentSnapshot = await getDocs(studentQuery);
      const studentList = studentSnapshot.docs.map(doc => {
          const data = doc.data();
          if (data.levelTest && data.levelTest.date && data.levelTest.date.toDate) {
              data.levelTest.date = data.levelTest.date.toDate();
          }
          return { id: doc.id, ...data } as Student
      });
      
      // Fetch questions
      const questionQuery = query(collection(db, "levelTestQuestions"), orderBy("order"));
      const questionSnapshot = await getDocs(questionQuery);
      const questionList = questionSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));

      setStudents(studentList.sort((a,b) => (a.displayName || "").localeCompare(b.displayName || "")));
      setQuestions(questionList);

    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleResetTest = async (studentId: string) => {
    try {
      const studentDocRef = doc(db, "users", studentId);
      await setDoc(studentDocRef, {
        level: deleteField(),
        levelTest: deleteField(),
      }, { merge: true });
      toast({
        title: "Test Reset",
        description: "The student's test results have been reset.",
      });
      setSelectedStudent(null);
      fetchData(); // Refresh the list
    } catch (error) {
      console.error("Error resetting test:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not reset the student's test. Please try again.",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (selectedStudent) {
    if (!selectedStudent.levelTest?.answers) {
        return (
            <div>
                 <Button onClick={() => setSelectedStudent(null)}>Back</Button>
                <p>{selectedStudent.displayName} has not taken the test.</p>
            </div>
        )
    }
    return (
      <TestResultViewer 
        userForResults={selectedStudent} 
        answers={selectedStudent.levelTest.answers}
        score={selectedStudent.levelTest.score ?? 0}
        level={selectedStudent.level ?? 'N/A'}
        questions={questions}
        onBack={() => setSelectedStudent(null)}
      />
    )
  }

  const formatDate = (date: any) => {
    if (!date) return 'N/A';
    if (date instanceof Date) return date.toLocaleDateString();
    if (date instanceof Timestamp) return date.toDate().toLocaleDateString();
    return 'Invalid Date';
  }

  return (
    <Card>
      <CardHeader className="flex flex-row justify-between items-center">
        <div>
          <CardTitle><Translatable>Students' Level Test Results</Translatable></CardTitle>
          <CardDescription><Translatable>Here are the level test results of your students.</Translatable></CardDescription>
        </div>
        {isAdmin && (
            <Button onClick={() => router.push('/level-test/manage')}>
              <Edit className="mr-2 h-4 w-4" />
              <Translatable>Manage Questions</Translatable>
            </Button>
        )}
      </CardHeader>
      <CardContent>
        {students.length > 0 ? (
          <ul className="space-y-2">
            {students.filter(s => s.levelTest).map((student) => (
              <li key={student.id} className="rounded-lg border">
                <div className="flex justify-between items-center p-4">
                  <button onClick={() => student.level && setSelectedStudent(student)} disabled={!student.level} className="flex-1 text-left disabled:cursor-not-allowed">
                    <div className="grid grid-cols-3 items-center">
                      <span className="font-semibold truncate">{student.displayName}</span>
                      <span className="text-sm text-muted-foreground text-center">
                          {student.levelTest?.date ? formatDate(student.levelTest.date) : "N/A"}
                      </span>
                      <span className={`font-bold text-lg text-right ${student.level ? 'text-primary' : 'text-muted-foreground'}`}>
                        {student.level || "Not Tested"}
                      </span>
                    </div>
                  </button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="ml-2" disabled={!student.level}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete {student.displayName}'s test results and allow them to take the test again. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleResetTest(student.id)} className="bg-destructive hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </li>
            ))}
             {students.filter(s => !s.levelTest).length > 0 &&
                <p className="text-sm text-muted-foreground pt-4"><Translatable>Some students have not taken the test yet.</Translatable></p>
            }
          </ul>
        ) : (
          <p><Translatable>No students have taken the test yet.</Translatable></p>
        )}
      </CardContent>
    </Card>
  )
}

export default function LevelTestPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  
  const PageView = () => {
    if (user?.job === 'teacher' || user?.email?.toLowerCase() === 'admin@gmail.com') {
      return <TeacherView />;
    }
    return <StudentLevelTestView />;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
        <PageView />
    </div>
  );
}




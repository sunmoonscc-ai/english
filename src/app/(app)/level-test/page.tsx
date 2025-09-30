
"use client";

import { useState, useEffect, useCallback } from "react";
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
import { Loader2 } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { doc, updateDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from "@/components/translatable";
import { User } from "@/components/auth-provider";

const questions = [
  {
    id: 1,
    text: "The marketing department will launch ________ new social media campaign next week.",
    options: [
      { id: "a", text: "it" },
      { id: "b", text: "its" },
      { id: "c", text: "their" },
      { id: "d", text: "they" },
    ],
    answer: "b",
  },
  {
    id: 2,
    text: "The company's CEO has implemented the company's ________ procedures for employees in accordance with the Law.",
    options: [
      { id: "a", text: "disciplinary" },
      { id: "b", text: "disciplined" },
      { id: "c", text: "disciplining" },
      { id: "d", text: "discipline" },
    ],
    answer: "a",
  },
  {
    id: 3,
    text: "Scandinavian inflation has been ________ in the last couple of months and its governments are taking further measures to keep inflation numbers down.",
    options: [
      { id: "a", text: "enhanced" },
      { id: "b", text: "overturned" },
      { id: "c", text: "subdued" },
      { id: "d", text: "upturned" },
    ],
    answer: "c",
  },
];

const getLevelFromScore = (score: number) => {
    const percentage = (score / questions.length) * 100;
    if (percentage < 40) return 'A1';
    if (percentage < 60) return 'A2';
    if (percentage < 80) return 'B1';
    return 'B2';
};

const TestTaker = ({ onTestComplete }: { onTestComplete: () => void }) => {
    const [answers, setAnswers] = useState<Record<number, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();
    const { user, reloadUser } = useAuth();
    const [timeLeft, setTimeLeft] = useState(60);

    const handleSubmit = useCallback(async () => {
        setIsSubmitting(true);
        try {
            let score = 0;
            questions.forEach(q => {
                if (answers[q.id] === q.answer) {
                    score++;
                }
            });

            const level = getLevelFromScore(score);

            if (user) {
                const userDocRef = doc(db, "users", user.uid);
                await updateDoc(userDocRef, { level });
            }

            toast({
                title: "Level Test Completed!",
                description: `Your score is ${score}/${questions.length}. Your estimated level is ${level}.`,
            });
            await reloadUser();
            onTestComplete();
        } catch (error) {
            console.error("Level test submission failed:", error);
            toast({
                variant: "destructive",
                title: "An error occurred",
                description: "Failed to submit your test. Please try again.",
            });
            setIsSubmitting(false);
        }
    }, [answers, onTestComplete, toast, user, reloadUser]);

    useEffect(() => {
        if (timeLeft > 0) {
            const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
            return () => clearTimeout(timer);
        } else if (!isSubmitting) {
            handleSubmit();
        }
    }, [timeLeft, handleSubmit, isSubmitting]);

    const formatTime = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
    };

    const handleAnswerChange = (questionId: number, value: string) => {
        setAnswers(prev => ({ ...prev, [questionId]: value }));
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle><Translatable>Level Test in Progress</Translatable></CardTitle>
                    <div className="text-2xl font-bold text-primary">{formatTime(timeLeft)}</div>
                </div>
            </CardHeader>
            <CardContent className="space-y-8">
                {questions.map((q, index) => (
                    <div key={q.id}>
                        <p className="font-semibold mb-4">{index + 1}. {q.text}</p>
                        <RadioGroup onValueChange={(value) => handleAnswerChange(q.id, value)} value={answers[q.id]} className="space-y-2">
                            {q.options.map(opt => (
                                <div key={opt.id} className="flex items-center space-x-2">
                                    <RadioGroupItem value={opt.id} id={`q${q.id}-${opt.id}`} />
                                    <Label htmlFor={`q${q.id}-${opt.id}`}>{opt.text}</Label>
                                </div>
                            ))}
                        </RadioGroup>
                    </div>
                ))}
            </CardContent>
            <CardFooter>
                <Button onClick={handleSubmit} disabled={isSubmitting || timeLeft === 0}>
                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Translatable>Submit</Translatable>}
                </Button>
            </CardFooter>
        </Card>
    );
};

const StudentLevelTestView = () => {
    const { user, reloadUser } = useAuth();
    const [testState, setTestState] = useState<'idle' | 'instructions' | 'taking'>('idle');

    useEffect(() => {
        if (user?.level) {
            setTestState('idle');
        }
    }, [user]);

    const handleTestComplete = async () => {
        await reloadUser();
        setTestState('idle');
    };

    if (user?.level) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle><Translatable>Your Level Test Result</Translatable></CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-lg"><Translatable>Your estimated English proficiency level is:</Translatable></p>
                    <p className="text-4xl font-bold text-primary mt-2">{user.level}</p>
                    <p className="text-muted-foreground mt-4">
                        <Translatable>This level is based on the Common European Framework of Reference for Languages (CEFR).</Translatable>
                    </p>
                </CardContent>
            </Card>
        );
    }
    
    if (testState === 'taking') {
        return <TestTaker onTestComplete={handleTestComplete} />;
    }

    if (testState === 'instructions') {
        return (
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
                        <Translatable>Start</Translatable>
                    </Button>
                </CardFooter>
            </Card>
        )
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle><Translatable>Start Your Level Test</Translatable></CardTitle>
            </CardHeader>
            <CardContent>
                <p><Translatable>You have not completed the level test yet. Please take the test to get your personalized learning plan.</Translatable></p>
            </CardContent>
            <CardFooter>
                <Button onClick={() => setTestState('instructions')}>
                    <Translatable>Start Level Test</Translatable>
                </Button>
            </CardFooter>
        </Card>
    );
};

interface Student extends User {
  id: string;
}

const TeacherView = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const q = query(collection(db, "users"), where("job", "==", "student"));
        const querySnapshot = await getDocs(q);
        const studentList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
        setStudents(studentList);
      } catch (error) {
        console.error("Error fetching students:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStudents();
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle><Translatable>Students' Level Test Results</Translatable></CardTitle>
        <CardDescription><Translatable>Here are the level test results of your students.</Translatable></CardDescription>
      </CardHeader>
      <CardContent>
        {students.length > 0 ? (
          <ul className="space-y-4">
            {students.map((student) => (
              <li key={student.id} className="p-4 rounded-lg border flex justify-between items-center">
                <span className="font-semibold">{student.displayName}</span>
                <span className={`font-bold text-lg ${student.level ? 'text-primary' : 'text-muted-foreground'}`}>{student.level || "Not Tested"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p><Translatable>No students found.</Translatable></p>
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

  return (
    <div className="container mx-auto p-4 md:p-8">
      {user?.job === 'teacher' ? <TeacherView /> : <StudentLevelTestView />}
    </div>
  );
}


"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, updateDoc, query, orderBy, where } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, BrainCircuit } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from '@/components/translatable';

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
  onTestComplete: () => void;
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
        await updateDoc(userDocRef, {
          level,
          levelTest: {
            answers,
            date: new Date(),
            score,
          }
        });
        await reloadUser();
      }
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

const TestCompletedView = ({ level }: { level: string }) => {
  return (
    <Card className="text-center">
      <CardHeader>
        <BrainCircuit className="mx-auto h-16 w-16 text-primary" />
        <CardTitle className="text-3xl"><Translatable>Test Completed</Translatable></CardTitle>
        <CardDescription>
          <Translatable>You have already completed the level test.</Translatable>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground"><Translatable>Your current estimated level is:</Translatable></p>
        <p className="text-4xl font-bold text-primary mt-2">{level}</p>
      </CardContent>
       <CardFooter>
         <p className="text-xs text-muted-foreground mx-auto"><Translatable>You can check your detailed results in the Learning History.</Translatable></p>
       </CardFooter>
    </Card>
  );
};

const TeacherView = () => {
  const router = useRouter();
  return (
    <Card>
      <CardHeader>
        <CardTitle><Translatable>Students' Level Test Results</Translatable></CardTitle>
        <CardDescription><Translatable>Review your students' level test performance and manage questions.</Translatable></CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground"><Translatable>You can view individual student results via the Learning History page.</Translatable></p>
      </CardContent>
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
  const { toast } = useToast();

  const fetchQuestions = useCallback(async () => {
    setIsLoadingQuestions(true);
    try {
      const q = query(collection(db, "levelTestQuestions"), orderBy("order"));
      const querySnapshot = await getDocs(q);
      const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
      setQuestions(fetchedQuestions);
      if (fetchedQuestions.length === 0) {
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
      setIsLoadingQuestions(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user && user.job === 'student' && !user.level) {
      fetchQuestions();
    } else {
        setIsLoadingQuestions(false);
    }
  }, [user, fetchQuestions]);

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null; // Should be redirected by layout
  }

  const isStudent = user.job === 'student';
  const hasTakenTest = !!user.level;

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">
          <Translatable>Level Test</Translatable>
        </h1>
        <p className="text-muted-foreground">
          <Translatable>
            {isStudent 
              ? "Assess your current English proficiency with our comprehensive test."
              : "Review your students' level test performance."
            }
          </Translatable>
        </p>
      </div>
      <div className="mt-6 flex justify-center">
        <div className="w-full max-w-4xl space-y-6">
          {isLoadingQuestions ? (
            <div className="flex h-full w-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : isStudent ? (
            hasTakenTest ? (
              <TestCompletedView level={user.level!} />
            ) : (
              questions.length > 0 ? (
                <TestTaker questions={questions} onTestComplete={reloadUser} user={user} reloadUser={reloadUser} />
              ) : (
                <Card className="text-center">
                  <CardHeader>
                    <CardTitle><Translatable>Test Unavailable</Translatable></CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground"><Translatable>The level test is not available at the moment. Please check back later.</Translatable></p>
                  </CardContent>
                </Card>
              )
            )
          ) : (
            <TeacherView />
          )}
        </div>
      </div>
    </div>
  );
}

    
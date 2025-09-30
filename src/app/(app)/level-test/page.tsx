
"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { levelTest } from "@/ai/flows/level-test-flow";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { doc, updateDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from "@/components/translatable";
import { User } from "@/components/auth-provider";

const TestTaker = ({ onTestComplete }: { onTestComplete: () => void }) => {
    const [writing, setWriting] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast } = useToast();
    const [timeLeft, setTimeLeft] = useState(60);

    const handleSubmit = useCallback(async () => {
        if (!writing.trim()) {
            toast({
                variant: "destructive",
                title: "Incomplete Submission",
                description: "Please write something before submitting.",
            });
            return;
        }
        setIsSubmitting(true);
        try {
            const result = await levelTest({ writing });

            const currentUser = auth.currentUser;
            if (currentUser) {
                const userDocRef = doc(db, "users", currentUser.uid);
                await updateDoc(userDocRef, {
                    level: result.level,
                });
            }

            toast({
                title: "Level Test Completed!",
                description: `Your estimated level is ${result.level}.`,
            });
            onTestComplete();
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
    }, [writing, onTestComplete, toast]);

    useEffect(() => {
        if (timeLeft > 0) {
            const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
            return () => clearTimeout(timer);
        } else {
            handleSubmit();
        }
    }, [timeLeft, handleSubmit]);

    const formatTime = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle><Translatable>Level Test in Progress</Translatable></CardTitle>
                    <div className="text-2xl font-bold text-primary">{formatTime(timeLeft)}</div>
                </div>
            </CardHeader>
            <CardContent>
                <Textarea
                    placeholder="Write your response here..."
                    value={writing}
                    onChange={(e) => setWriting(e.target.value)}
                    rows={10}
                    disabled={isSubmitting || timeLeft === 0}
                    className="resize-none"
                />
            </CardContent>
            <CardFooter>
                <Button onClick={handleSubmit} disabled={isSubmitting || timeLeft === 0 || !writing.trim()}>
                    {isSubmitting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                        <Translatable>Submit</Translatable>
                    )}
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
  const { auth } = require("@/lib/firebase");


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

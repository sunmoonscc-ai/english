
"use client";

import { useState, useEffect } from "react";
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

const StudentLevelTestSubmission = () => {
  const { user, reloadUser } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [writing, setWriting] = useState("");
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!user) return;
    setIsSubmitting(true);
    try {
      const result = await levelTest({ writing });
      
      const userDocRef = doc(db, "users", user.uid);
      await updateDoc(userDocRef, {
        level: result.level,
      });

      await reloadUser(); // Reload user data to get the new level

      toast({
        title: "Level Test Completed!",
        description: `Your estimated level is ${result.level}.`,
      });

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

  return (
    <Card>
      <CardHeader>
        <CardTitle><Translatable>English Level Test</Translatable></CardTitle>
        <CardDescription>
          <Translatable>To personalize your learning experience, please write a short paragraph in English about your hobbies or interests. This will help us estimate your proficiency level.</Translatable>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Textarea
          placeholder="Write about your hobbies here... (e.g., I enjoy playing soccer with my friends on weekends. I also like reading fantasy novels and watching movies.)"
          value={writing}
          onChange={(e) => setWriting(e.target.value)}
          rows={6}
          disabled={isSubmitting}
        />
      </CardContent>
      <CardFooter>
        <Button onClick={handleSubmit} disabled={isSubmitting || !writing.trim()}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          <Translatable>Submit</Translatable>
        </Button>
      </CardFooter>
    </Card>
  );
};

const StudentView = () => {
  const { user } = useAuth();
  const [showTest, setShowTest] = useState(false);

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

  if (showTest) {
    return <StudentLevelTestSubmission />;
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
          <Button onClick={() => setShowTest(true)}>
            <Translatable>Start Level Test</Translatable>
          </Button>
        </CardFooter>
      </Card>
  )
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
      {user?.job === 'teacher' ? <TeacherView /> : <StudentView />}
    </div>
  );
}

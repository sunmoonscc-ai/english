"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Translatable } from "@/components/translatable";
import { Loader2 } from "lucide-react";
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface Student extends User {
  id: string;
}

const formatDate = (date: any) => {
    if (!date) return 'N/A';
    // Firebase Timestamps need to be converted to JS Dates
    if (date instanceof Timestamp) {
        return date.toDate().toLocaleDateString();
    }
    if (date instanceof Date) {
        return date.toLocaleDateString();
    }
    // Handle cases where date might be a string (though less ideal)
    const d = new Date(date);
    if (!isNaN(d.getTime())) {
        return d.toLocaleDateString();
    }
    return 'Invalid Date';
}


const TeacherView = () => {
    const [students, setStudents] = useState<Student[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchStudents = useCallback(async () => {
        setIsLoading(true);
        try {
            const q = query(collection(db, "users"), where("job", "==", "student"));
            const querySnapshot = await getDocs(q);
            const studentList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Student));
            setStudents(studentList.sort((a,b) => (a.displayName || "").localeCompare(b.displayName || "")));
        } catch (error) {
            console.error("Error fetching students:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    if (isLoading) {
        return <Loader2 className="mx-auto h-8 w-8 animate-spin" />;
    }

    return (
        <Card>
          <CardHeader>
            <CardTitle><Translatable>Students' Learning History</Translatable></CardTitle>
            <CardDescription>
                <Translatable>Select a student to view their learning history.</Translatable>
            </CardDescription>
          </CardHeader>
          <CardContent>
             {students.length > 0 ? (
                <Accordion type="single" collapsible className="w-full">
                    {students.map((student) => (
                        <AccordionItem value={student.id} key={student.id}>
                            <AccordionTrigger>
                                <div className="flex justify-between items-center w-full pr-4">
                                    <span className="font-semibold truncate">{student.displayName}</span>
                                    <span className={`font-bold text-lg ${student.level ? 'text-primary' : 'text-muted-foreground'}`}>
                                        {student.level || "Not Tested"}
                                    </span>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                                <ul className="space-y-4 p-4 bg-muted/50 rounded-lg">
                                    {student.levelTest?.date && (
                                         <li className="p-4 rounded-lg border bg-background">
                                            <p className="font-semibold"><Translatable>Level Test</Translatable> ({formatDate(student.levelTest.date)})</p>
                                            <p className="text-muted-foreground"><Translatable>Completed level test with result</Translatable>: {student.level}</p>
                                        </li>
                                    )}
                                    {/* Dummy history for now, will be replaced with real data */}
                                    <li className="p-4 rounded-lg border bg-background">
                                        <p className="text-muted-foreground"><Translatable>No other learning activities recorded yet.</Translatable></p>
                                    </li>
                                </ul>
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
             ) : (
                <p><Translatable>No students found.</Translatable></p>
             )}
          </CardContent>
        </Card>
    );
};

const StudentView = () => {
    return (
        <Card>
            <CardHeader>
                <CardTitle><Translatable>My Activities</Translatable></CardTitle>
                <CardDescription>
                    <Translatable>
                        Here is a list of your recent learning activities.
                    </Translatable>
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="p-4 rounded-lg border text-center">
                    <p className="text-muted-foreground"><Translatable>No learning history found.</Translatable></p>
                </div>
            </CardContent>
        </Card>
    );
};


export default function LearningHistoryPage() {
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
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Learning History</Translatable></h1>
        {user?.job === 'teacher' ? <TeacherView /> : <StudentView />}
      </div>
    </div>
  );
}

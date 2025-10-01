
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
import { collection, query, where, getDocs, Timestamp, doc, getDoc, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { scenarios } from "../learning/page";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface Student extends User {
  id: string;
}

const formatDate = (date: any) => {
    if (!date) return 'N/A';
    if (date instanceof Timestamp) {
        return date.toDate().toLocaleString();
    }
    if (date instanceof Date) {
        return date.toLocaleString();
    }
    const d = new Date(date);
    if (!isNaN(d.getTime())) {
        return d.toLocaleString();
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
            const studentListPromises = querySnapshot.docs.map(async (docSnapshot) => {
                const studentData = { id: docSnapshot.id, ...docSnapshot.data() } as Student;
                const rolePlaysQuery = query(collection(db, `users/${docSnapshot.id}/rolePlays`), orderBy("date", "desc"));
                const rolePlaysSnapshot = await getDocs(rolePlaysQuery);
                studentData.rolePlays = rolePlaysSnapshot.docs.map(rpDoc => ({id: rpDoc.id, ...rpDoc.data()}));
                
                // Also fetch level test data for the student
                const userDoc = await getDoc(doc(db, "users", docSnapshot.id));
                if(userDoc.exists()) {
                    studentData.level = userDoc.data().level;
                    studentData.levelTest = userDoc.data().levelTest;
                }

                return studentData;
            });
            const studentList = await Promise.all(studentListPromises);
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
                                            <div className="flex justify-between items-center">
                                                <div>
                                                    <p className="font-semibold"><Translatable>Level Test</Translatable></p>
                                                    <p className="text-sm text-muted-foreground">{formatDate(student.levelTest.date)}</p>
                                                     <p className="mt-1"><Translatable>Result</Translatable>: <span className="font-bold text-primary">{student.level}</span></p>
                                                </div>
                                                <Button asChild variant="outline" size="sm">
                                                    <Link href={`/level-test/reading?studentId=${student.id}`}>View Report</Link>
                                                </Button>
                                            </div>
                                        </li>
                                    )}
                                    {student.rolePlays && student.rolePlays.length > 0 ? (
                                        student.rolePlays.map((play: any) => {
                                            const scenario = scenarios.find(s => s.id === play.scenarioId);
                                            return (
                                                <li key={play.id} className="p-4 rounded-lg border bg-background">
                                                    <div className="flex justify-between items-center">
                                                        <div>
                                                            <p className="font-semibold"><Translatable>{scenario?.title || "Role Play"}</Translatable></p>
                                                            <p className="text-sm text-muted-foreground">{formatDate(play.date)}</p>
                                                        </div>
                                                        <Button asChild variant="outline" size="sm">
                                                            <Link href={`/learning/report/${play.id}?studentId=${student.id}`}>View Report</Link>
                                                        </Button>
                                                    </div>
                                                </li>
                                            );
                                        })
                                    ) : (
                                       !student.levelTest?.date && <li className="p-4 rounded-lg border bg-background">
                                            <p className="text-muted-foreground"><Translatable>No activities recorded yet.</Translatable></p>
                                        </li>
                                    )}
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

const StudentView = ({ user }: { user: User }) => {
    const [history, setHistory] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchHistory = useCallback(async () => {
        if (!user.uid) return;
        setIsLoading(true);
        try {
            // Combine level test and role plays into one history list
            let fullHistory: any[] = [];
            
            // Fetch and add level test result if it exists
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists() && userDoc.data().levelTest) {
                fullHistory.push({ type: 'levelTest', ...userDoc.data().levelTest });
            }

            // Fetch and add role plays
            const rolePlaysQuery = query(collection(db, `users/${user.uid}/rolePlays`), orderBy("date", "desc"));
            const rolePlaysSnapshot = await getDocs(rolePlaysQuery);
            const rolePlays = rolePlaysSnapshot.docs.map(doc => ({ id: doc.id, type: 'rolePlay', ...doc.data() }));
            fullHistory = [...fullHistory, ...rolePlays];

            // Sort by date, descending
            fullHistory.sort((a, b) => {
                const dateA = a.date instanceof Timestamp ? a.date.toMillis() : new Date(a.date).getTime();
                const dateB = b.date instanceof Timestamp ? b.date.toMillis() : new Date(b.date).getTime();
                return dateB - dateA;
            });
            
            setHistory(fullHistory);

        } catch (error) {
            console.error("Error fetching learning history:", error);
        } finally {
            setIsLoading(false);
        }
    }, [user]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    if (isLoading) {
        return <Loader2 className="mx-auto h-8 w-8 animate-spin" />;
    }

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
                {history.length > 0 ? (
                    <ul className="space-y-4">
                        {history.map((item, index) => {
                            if (item.type === 'levelTest') {
                                return (
                                    <li key={`level-test-${index}`} className="p-4 rounded-lg border">
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold"><Translatable>Level Test</Translatable></p>
                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                                <p className="mt-2"><Translatable>Completed with level</Translatable>: <span className="font-bold text-primary">{item.level}</span></p>
                                            </div>
                                            <Button asChild variant="outline" size="sm">
                                                <Link href="/level-test/reading">View Report</Link>
                                            </Button>
                                        </div>
                                    </li>
                                );
                            }
                            
                            const scenario = scenarios.find(s => s.id === item.scenarioId);
                            return (
                                <li key={item.id} className="p-4 rounded-lg border">
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <p className="font-semibold"><Translatable>{scenario?.title || "Role Play"}</Translatable></p>
                                            <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                        </div>
                                        <Button asChild variant="outline" size="sm">
                                            <Link href={`/learning/report/${item.id}`}>View Report</Link>
                                        </Button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <div className="p-4 rounded-lg border text-center">
                        <p className="text-muted-foreground"><Translatable>No learning history found.</Translatable></p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};


export default function LearningHistoryPage() {
  const { user, loading } = useAuth();
  
  if (loading || !user) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Learning History</Translatable></h1>
        {user?.job === 'teacher' && !isAdmin ? <TeacherView /> : <StudentView user={user} />}
      </div>
    </div>
  );
}

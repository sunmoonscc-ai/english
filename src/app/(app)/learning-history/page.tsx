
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
import { collection, query, where, getDocs, Timestamp, doc, getDoc, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useRouter, useSearchParams } from "next/navigation";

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
    const [studentHistories, setStudentHistories] = useState<Record<string, any[]>>({});

    const fetchStudentsAndHistories = useCallback(async () => {
        try {
            const q = query(collection(db, "users"), where("job", "==", "student"));
            const querySnapshot = await getDocs(q);

            const studentListPromises = querySnapshot.docs.map(async (docSnapshot) => {
                const studentData = { id: docSnapshot.id, ...docSnapshot.data() } as Student;
                const rolePlaysQuery = query(collection(db, `users/${studentData.id}/rolePlays`), orderBy('date', 'desc'));
                const rolePlaysSnapshot = await getDocs(rolePlaysQuery);
                const rolePlays = rolePlaysSnapshot.docs.map(doc => ({ id: doc.id, type: 'rolePlay', ...doc.data() }));

                let fullHistory: any[] = [...rolePlays];
                
                if (studentData.levelTest) {
                    fullHistory.push({ type: 'levelTest', title: 'Level Test - Reading', order: 1, ...studentData.levelTest });
                }
                if (studentData.writingTest) {
                    fullHistory.push({ type: 'writingTest', title: 'Level Test - Writing', order: 2, ...studentData.writingTest });
                }

                fullHistory.sort((a, b) => {
                    if (a.date && b.date) {
                        const dateA = a.date.toMillis ? a.date.toMillis() : new Date(a.date).getTime();
                        const dateB = b.date.toMillis ? b.date.toMillis() : new Date(b.date).getTime();
                        return dateB - dateA;
                    }
                    if (a.order && b.order) return a.order - b.order;
                    return 0;
                });
                
                setStudentHistories(prev => ({...prev, [studentData.id]: fullHistory}));
                
                return studentData;
            });

            const studentList = await Promise.all(studentListPromises);
            setStudents(studentList.sort((a,b) => (a.displayName || "").localeCompare(b.displayName || "")));

        } catch (error) {
            console.error("Error fetching students and histories:", error);
        }
    }, []);

    useEffect(() => {
        fetchStudentsAndHistories();
    }, [fetchStudentsAndHistories]);
    
    const formatTestResults = (student: Student) => {
        const readingResult = student.level ? `Reading: ${student.level}` : 'Reading: (no)';
        const writingResult = student.writingCefrLevel ? `Writing: ${student.writingCefrLevel}` : 'Writing: (no)';

        if (!student.level && !student.writingCefrLevel) {
            return <span className="font-bold text-lg text-muted-foreground">Not Tested</span>;
        }

        return (
             <div className="flex flex-col items-end text-sm">
                <span className={student.level ? 'font-semibold text-primary' : 'font-normal text-muted-foreground'}>{readingResult}</span>
                <span className={student.writingCefrLevel ? 'font-semibold text-primary' : 'font-normal text-muted-foreground'}>{writingResult}</span>
            </div>
        );
    };
    
    return (
        <Card>
          <CardHeader>
            <CardTitle>Students' Learning History</CardTitle>
            <CardDescription>
                Select a student to view their learning history.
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
                                    {formatTestResults(student)}
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                                {studentHistories[student.id] ? (
                                    studentHistories[student.id].length > 0 ? (
                                    <ul className="space-y-4 p-4 bg-muted/50 rounded-lg">
                                        {studentHistories[student.id].map((item, index) => {
                                            if (item.type === 'rolePlay') {
                                                return (
                                                    <li key={`roleplay-${student.id}-${index}`} className="p-4 rounded-lg border bg-background">
                                                        <div className="flex justify-between items-center">
                                                            <div>
                                                                <p className="font-semibold">{item.scenarioTitle}</p>
                                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                                            </div>
                                                             <Button asChild variant="outline" size="sm">
                                                              <Link href={`/learning/report/${item.id}?studentId=${student.id}&from=history`}>View Report</Link>
                                                            </Button>
                                                        </div>
                                                    </li>
                                                )
                                            }
                                            if (item.type === 'levelTest') {
                                                return (
                                                    <li key={`level-${student.id}-${index}`} className="p-4 rounded-lg border bg-background">
                                                        <div className="flex justify-between items-center">
                                                            <div>
                                                                <p className="font-semibold">{item.title}</p>
                                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                                                <p className="mt-1">Result: <span className="font-bold text-primary">{item.level}</span></p>
                                                            </div>
                                                             <Button asChild variant="outline" size="sm">
                                                              <Link href={`/level-test/reading?studentId=${student.id}&from=history`}>View Report</Link>
                                                            </Button>
                                                        </div>
                                                    </li>
                                                )
                                            }
                                            if (item.type === 'writingTest') {
                                                return (
                                                    <li key={`writing-${student.id}-${index}`} className="p-4 rounded-lg border bg-background">
                                                        <div className="flex justify-between items-center">
                                                            <div>
                                                                <p className="font-semibold">{item.title}</p>
                                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                                                <p className="mt-1">Result: <span className="font-bold text-primary">{item.assessment?.cefrLevel || '(Processing)'}</span></p>
                                                            </div>
                                                            <Button asChild variant="outline" size="sm">
                                                              <Link href={`/level-test/writing/report?studentId=${student.id}&from=history`}>View Report</Link>
                                                            </Button>
                                                        </div>
                                                    </li>
                                                )
                                            }
                                            return null;
                                        })}
                                    </ul>
                                    ) : (
                                        <div className="p-4 rounded-lg border bg-background">
                                            <p className="text-muted-foreground">No activities recorded yet.</p>
                                        </div>
                                    )
                                ) : <p>Loading history...</p>}
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
             ) : (
                <p>No students found.</p>
             )}
          </CardContent>
        </Card>
    );
};

const StudentView = () => {
    const [history, setHistory] = useState<any[]>([]);
    const router = useRouter();
    const { user } = useAuth();

    const fetchHistory = useCallback(async () => {
        if (!user?.uid) return;
        
        try {
            let fullHistory: any[] = [];
            
            const rolePlaysQuery = query(collection(db, `users/${user.uid}/rolePlays`), orderBy('date', 'desc'));
            const rolePlaysSnapshot = await getDocs(rolePlaysQuery);
            const rolePlays = rolePlaysSnapshot.docs.map(doc => ({ id: doc.id, type: 'rolePlay', ...doc.data() }));

            fullHistory = [...rolePlays];

            if (user.levelTest) {
                fullHistory.push({ type: 'levelTest', title: 'Level Test - Reading', order: 1, ...user.levelTest });
            }

            if (user.writingTest) {
                fullHistory.push({ type: 'writingTest', title: 'Level Test - Writing', order: 2, ...user.writingTest });
            }

            fullHistory.sort((a, b) => {
                if (a.date && b.date) {
                    const dateA = a.date.toMillis ? a.date.toMillis() : new Date(a.date).getTime();
                    const dateB = b.date.toMillis ? b.date.toMillis() : new Date(b.date).getTime();
                    return dateB - dateA;
                }
                if (a.order && b.order) return a.order - b.order;
                return 0;
            });
            
            setHistory(fullHistory);
        } catch (error) {
            console.error("Error fetching learning history:", error);
        }
    }, [user]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);
    
    const handleViewReport = (path: string) => {
        router.push(`${path}${path.includes('?') ? '&' : '?'}from=history`);
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>My Activities</CardTitle>
                <CardDescription>
                    Here is a list of your recent learning activities.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {history.length > 0 ? (
                    <ul className="space-y-4">
                        {history.map((item, index) => {
                            if (item.type === 'rolePlay') {
                                return (
                                    <li key={`role-play-${index}`} className="p-4 rounded-lg border">
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold">{item.scenarioTitle}</p>
                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                            </div>
                                            <Button onClick={() => handleViewReport(`/learning/report/${item.id}`)} variant="outline" size="sm">
                                                View Report
                                            </Button>
                                        </div>
                                    </li>
                                );
                            }
                            if (item.type === 'levelTest') {
                                return (
                                    <li key={`level-test-${index}`} className="p-4 rounded-lg border">
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold">{item.title}</p>
                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                                <p className="mt-2">Result: <span className="font-bold text-primary">{item.level}</span></p>
                                            </div>
                                            <Button onClick={() => handleViewReport('/level-test/reading')} variant="outline" size="sm">
                                                View Report
                                            </Button>
                                        </div>
                                    </li>
                                );
                            }

                             if (item.type === 'writingTest') {
                                return (
                                    <li key={`writing-test-${index}`} className="p-4 rounded-lg border">
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold">{item.title}</p>
                                                <p className="text-sm text-muted-foreground">{formatDate(item.date)}</p>
                                                <p className="mt-2">Result: <span className="font-bold text-primary">{item.assessment?.cefrLevel || '(Processing)'}</span></p>
                                            </div>
                                            <Button onClick={() => handleViewReport(`/level-test/writing/report`)} variant="outline" size="sm">
                                                View Report
                                            </Button>
                                        </div>
                                    </li>
                                );
                            }
                            
                            return null;
                        })}
                    </ul>
                ) : (
                    <div className="p-4 rounded-lg border text-center">
                        <p className="text-muted-foreground">No learning history found.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};


export default function LearningHistoryPage() {
  const { user, loading } = useAuth();
  
  if (loading || !user) {
    return null;
  }
  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';
  const isTeacherOrAdmin = user?.job === 'teacher' || isAdmin;

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Learning History</h1>
        {isTeacherOrAdmin ? <TeacherView /> : <StudentView />}
      </div>
    </div>
  );
}

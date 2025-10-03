
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, DocumentData, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, MessageSquareWarning, Download, BrainCircuit, Bot, User as UserIcon, Check, Wand2, AlertTriangle, Sparkles } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { generateConversationFeedback } from '@/ai/flows/conversation-feedback-flow';
import type { ConversationFeedbackOutput, ConversationTurn } from '@/ai/flows/types';
import { User } from '@/components/auth-provider';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

const FeedbackItem = ({ title, content, icon, className }: { title: string, content: string | undefined, icon: React.ElementType, className?: string }) => {
    if (!content) return null;
    const Icon = icon;
    return (
        <div>
            <div className="flex items-center gap-2">
                <Icon className={cn("h-4 w-4", className)} />
                <h4 className="font-semibold">{title}</h4>
            </div>
            <p className="text-sm text-muted-foreground mt-1 ml-6 whitespace-pre-wrap">{content}</p>
        </div>
    );
};

export default function RolePlaySpeakingReportPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const [submission, setSubmission] = useState<DocumentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const historyId = searchParams.get('historyId'); 
  const studentId = searchParams.get('studentId'); 
  const [targetUser, setTargetUser] = useState<User | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateFeedback = useCallback(async (sub: DocumentData, targetUid: string, hId: string) => {
      setIsGenerating(true);
      try {
          const result = await generateConversationFeedback({
              title: sub.title?.replace(' Role-Play (Speaking)', '') || 'Scenario',
              description: sub.description,
              conversation: sub.conversation,
          });
          const historyDocRef = doc(db, 'users', targetUid, 'learningHistory', hId);
          await setDoc(historyDocRef, { assessment: result }, { merge: true });
          setSubmission(prev => prev ? { ...prev, assessment: result } : { assessment: result });
      } catch (e) {
          console.error("Failed to generate feedback:", e);
          setError("Could not generate AI feedback for this conversation.");
      } finally {
          setIsGenerating(false);
      }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
        router.replace('/login');
        return;
    }
    
    const getTargetUser = async () => {
        if (studentId && user?.uid !== studentId) {
            const studentDoc = await getDoc(doc(db, 'users', studentId));
            return studentDoc.exists() ? { uid: studentDoc.id, ...studentDoc.data() } as User : null;
        }
        return user;
    }

    const fetchHistory = async (target: User, hId: string) => {
        try {
            const historyDocRef = doc(db, 'users', target.uid, 'learningHistory', hId);
            const historyDoc = await getDoc(historyDocRef);

            if (historyDoc.exists()) {
                const data = historyDoc.data();
                setSubmission(data);
                if (!data.assessment) {
                    // Generate assessment if it doesn't exist
                    generateFeedback(data, target.uid, hId);
                }
            } else {
                setError('Role-Play activity record not found.');
            }
        } catch (err) {
            setError('Failed to fetch activity record.');
            console.error(err);
        }
    }

    const initialize = async () => {
        const hId = historyId || searchParams.get('historyId');
        if (!hId) {
            setError('No history ID provided.');
            return;
        }

        const tUser = await getTargetUser();
        if (tUser) {
            setTargetUser(tUser);
            await fetchHistory(tUser, hId);
        } else {
            setError('User not found.');
        }
    }

    initialize();
  }, [user, loading, studentId, historyId, router, searchParams, generateFeedback]);
  
  const handleDownload = async () => {
    if (!reportRef.current || !targetUser) return;
    
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const now = new Date();
      const fileName = `${format(now, 'yyyyMMdd_HHmm')}_${targetUser.displayName || 'user'}_role-play_report.pdf`;
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'px',
        format: [canvas.width, canvas.height],
      });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(fileName);
    } catch (error) {
      console.error("Error generating PDF:", error);
    }
  };

  const handleBack = () => {
    const from = searchParams.get('from');
    router.push(from === 'history' ? '/learning-history' : '/learning');
  }

  if (error) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <MessageSquareWarning className="h-12 w-12 text-destructive mb-4" />
        <h1 className="text-2xl font-bold text-destructive">Error</h1>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={handleBack} className="mt-4">
          <ArrowLeft className="mr-2" /> Back
        </Button>
      </div>
    );
  }

  if (loading || !submission || !targetUser) {
    return (
      <div className="container mx-auto flex items-center justify-center p-8">
        <Loader2 className="h-12 w-12 animate-spin" />
      </div>
    );
  }
  
  const assessmentData: ConversationFeedbackOutput | null = submission.assessment;
  const conversation: ConversationTurn[] | null = submission.conversation;
  const scenarioTitle: string = submission.title?.replace(' Role-Play (Speaking)', '') || 'Scenario';

  return (
    <div className="container mx-auto p-4 md:p-8">
        <div className="flex items-center justify-between print:hidden mb-6">
            <h1 className="text-3xl font-bold tracking-tight">Role-Play Activity Report</h1>
            <div className="flex gap-2">
                <Button variant="outline" onClick={handleBack}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                </Button>
                <Button onClick={handleDownload}>
                    <Download className="mr-2 h-4 w-4" />
                    Download
                </Button>
            </div>
        </div>

        <div className="space-y-6" ref={reportRef}>
            <Card className="print:shadow-none print:border-none">
              <CardHeader>
                <CardTitle>Conversation Review: {submission.title}</CardTitle>
                <CardDescription>
                  Review your conversation and the AI's feedback on your responses.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {conversation?.map((turn, index) => {
                    if (turn.speaker === 'User') {
                        const feedback = assessmentData?.feedback?.find(fb => fb.userResponse === turn.text);
                        return (
                            <div key={index}>
                                 <div className="flex justify-end gap-3 mt-4">
                                    <div className="border p-3 rounded-lg rounded-br-none w-full max-w-[80%]">
                                        <p className="font-semibold text-primary">{targetUser.displayName || 'You'}</p>
                                        <p className="text-muted-foreground whitespace-pre-wrap">{turn.text}</p>
                                    </div>
                                    <div className="bg-secondary text-secondary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                                        <UserIcon className="h-5 w-5"/>
                                    </div>
                                </div>
                                {feedback && (
                                     <div className="mt-4 ml-auto mr-11 p-4 border border-blue-200 bg-blue-50/50 rounded-lg space-y-3 max-w-[calc(80%_+_0.75rem)]">
                                        <h3 className="font-bold text-blue-800 flex items-center gap-2"><Sparkles className="h-4 w-4" />AI Feedback</h3>
                                        <FeedbackItem title="Assessment" content={feedback.assessment} icon={Check} className="text-blue-600" />
                                        <FeedbackItem title="Strengths" content={feedback.strengths} icon={Check} className="text-green-600" />
                                        <FeedbackItem title="Weaknesses" content={feedback.weaknesses} icon={AlertTriangle} className="text-orange-600" />
                                        <FeedbackItem title="Suggestion" content={feedback.suggestions} icon={Wand2} className="text-purple-600" />
                                    </div>
                                )}
                                <Separator className="my-8" />
                            </div>
                        )
                    }
                    return (
                        <div key={index}>
                             <div className="flex gap-3">
                                <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                                    <Bot className="h-5 w-5"/>
                                </div>
                                <div className="bg-muted p-3 rounded-lg rounded-tl-none w-full max-w-[80%]">
                                    <p className="font-semibold text-primary">{scenarioTitle}</p>
                                    <p className="text-muted-foreground whitespace-pre-wrap">{turn.text}</p>
                                </div>
                            </div>
                        </div>
                    );
                })}
                {(isGenerating || !assessmentData) && (
                    <div className="text-center p-8">
                        <BrainCircuit className="mx-auto h-12 w-12 text-muted-foreground animate-pulse" />
                        <p className="mt-4 text-muted-foreground">AI assessment is being generated. This may take a moment...</p>
                    </div>
                )}
              </CardContent>
            </Card>
        </div>
    </div>
  );
}

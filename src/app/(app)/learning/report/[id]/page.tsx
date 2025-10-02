
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, getDoc, DocumentData, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { generateConversationReport } from '@/ai/flows/conversation-report-flow';
import { ConversationReportOutput } from '@/ai/flows/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, Lightbulb, CheckCircle2, MessageSquareWarning, Pencil, Download } from 'lucide-react';
import { Translatable } from '@/components/translatable';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';

type Message = {
  role: 'user' | 'model';
  content: string;
};

export default function ReportPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [report, setReport] = useState<ConversationReportOutput | null>(null);
  const [conversation, setConversation] = useState<DocumentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);


  const reportId = params.id as string;
  const studentId = searchParams.get('studentId'); // For teachers viewing student reports
  const targetUserId = studentId || user?.uid;

  const fetchReport = useCallback(async () => {
    if (!targetUserId || !reportId) return;

    try {
      const conversationDocRef = doc(db, `users/${targetUserId}/rolePlays`, reportId);
      const conversationDoc = await getDoc(conversationDocRef);

      if (!conversationDoc.exists()) {
        setError('Conversation not found.');
        setIsLoading(false);
        return;
      }
      
      const conversationData = conversationDoc.data();
      setConversation(conversationData);

      // Check if report is already generated and stored
      if (conversationData.report) {
        setReport(conversationData.report);
      } else {
        // Generate report if not exists
        const generatedReport = await generateConversationReport({
          scenarioTitle: conversationData.scenarioTitle,
          history: conversationData.history.filter((msg: Message) => msg.role === 'user' || msg.role === 'model'),
        });
        setReport(generatedReport);
        // Save the generated report back to Firestore to avoid re-generation
        await updateDoc(conversationDocRef, { report: generatedReport });
      }
    } catch (err) {
      console.error('Error fetching or generating report:', err);
      setError('Failed to load the report.');
    } finally {
      setIsLoading(false);
    }
  }, [reportId, targetUserId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const getFeedbackForMessage = (userMessage: string) => {
    return report?.feedbackItems.find(item => item.original.toLowerCase() === userMessage.toLowerCase());
  };
  
  const handleDownload = async () => {
    if (!reportRef.current || !user) return;
    setIsDownloading(true);

    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const now = new Date();
      const fileName = `${format(now, 'yyyyMMdd_HHmm')}_${user.displayName || 'user'}_roleplay.pdf`;
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'px',
        format: [canvas.width, canvas.height],
      });
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(fileName);
    } catch (error) {
      console.error("Error generating PDF:", error);
    } finally {
      setIsDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <h1 className="text-2xl font-bold"><Translatable>Generating Your Report...</Translatable></h1>
        <p className="text-muted-foreground"><Translatable>Please wait a moment.</Translatable></p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <MessageSquareWarning className="h-12 w-12 text-destructive mb-4" />
        <h1 className="text-2xl font-bold text-destructive"><Translatable>Error</Translatable></h1>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={() => router.push('/learning-history')} className="mt-4">
          <ArrowLeft className="mr-2" /> <Translatable>Back to History</Translatable>
        </Button>
      </div>
    );
  }

  if (!conversation || !report) {
    return null; // Should be handled by loading/error states
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between print:hidden mb-6">
            <h1 className="text-3xl font-bold tracking-tight"><Translatable>Conversation Report</Translatable></h1>
            <div className="flex gap-2">
                <Button variant="outline" onClick={() => router.back()}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    <Translatable>Back</Translatable>
                </Button>
                <Button onClick={handleDownload} disabled={isDownloading}>
                    {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Download className="mr-2 h-4 w-4" />}
                    <Translatable>Download</Translatable>
                </Button>
            </div>
        </div>
      <div className="space-y-6" ref={reportRef}>
        <Card className="print:shadow-none print:border-none">
          <CardHeader>
            <CardTitle><Translatable>Overall Feedback</Translatable></CardTitle>
            <CardDescription><Translatable>A summary of your performance in the '{conversation.scenarioTitle}' scenario.</Translatable></CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-base leading-relaxed">{report.overallFeedback}</p>
          </CardContent>
        </Card>

        <Card className="print:shadow-none print:border-none">
            <CardHeader>
                <CardTitle><Translatable>Detailed Analysis</Translatable></CardTitle>
                <CardDescription><Translatable>Here's a turn-by-turn breakdown of your conversation.</Translatable></CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {conversation.history.filter((msg: Message) => msg.role === 'model' && conversation.history.find((m: Message) => m.role === 'user')).map((msg: Message, index: number) => {
                    const userMessage = conversation.history.filter((m: Message) => m.role === 'user')[index];
                    const feedback = userMessage ? getFeedbackForMessage(userMessage.content) : null;
                    return (
                        <div key={index}>
                            {/* AI Message */}
                            <div className="flex justify-start mb-2">
                                <div className="rounded-lg border p-3 max-w-[75%] bg-muted">
                                    <p className="text-base">{msg.content}</p>
                                </div>
                            </div>

                            {/* User Message and Feedback */}
                            {userMessage && (
                                <div className="flex justify-end mb-4">
                                    <div className="w-full md:w-3/4 lg:w-2/3">
                                         <div className="rounded-lg border p-3 max-w-[100%] bg-primary text-primary-foreground mb-2">
                                            <p className="text-base">{userMessage.content}</p>
                                        </div>
                                        {feedback && (
                                            <div className="space-y-3 mt-2 text-sm">
                                                <div className="p-3 rounded-md bg-green-50 border border-green-200 text-green-800">
                                                    <div className="flex items-start gap-3">
                                                        <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0" />
                                                        <div>
                                                            <p className="font-bold">Feedback</p>
                                                            <p>{feedback.feedback}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                                 <div className="p-3 rounded-md bg-blue-50 border border-blue-200 text-blue-800">
                                                    <div className="flex items-start gap-3">
                                                        <Pencil className="h-5 w-5 mt-0.5 shrink-0" />
                                                        <div>
                                                            <p className="font-bold">Suggestion</p>
                                                            <p>{feedback.suggestion}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            {index < (conversation.history.filter((m: Message) => m.role === 'user').length - 1) && <Separator />}
                        </div>
                    );
                })}
            </CardContent>
        </Card>
      </div>
    </div>
  );
}

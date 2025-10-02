
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, getDoc, DocumentData, setDoc } from 'firebase/firestore';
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
import { ArrowLeft, Lightbulb, CheckCircle2, MessageSquareWarning, Pencil, Download } from 'lucide-react';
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
  const { user } = useAuth();
  const [report, setReport] = useState<ConversationReportOutput | null>(null);
  const [conversation, setConversation] = useState<DocumentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);


  const reportId = params.id as string;
  
  // Allow teachers/admins to view student reports
  const searchParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const studentId = searchParams.get('studentId');
  const targetUserId = studentId || user?.uid;


  const fetchReport = useCallback(async () => {
    if (!targetUserId || !reportId) return;

    try {
      const conversationDocRef = doc(db, `users/${targetUserId}/rolePlays`, reportId);
      const conversationDoc = await getDoc(conversationDocRef);

      if (!conversationDoc.exists()) {
        setError('Conversation not found.');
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
        await setDoc(conversationDocRef, { report: generatedReport }, { merge: true });
      }
    } catch (err) {
      console.error('Error fetching or generating report:', err);
      setError('Failed to load the report.');
    }
  }, [reportId, targetUserId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const getFeedbackForMessage = (userMessage: string) => {
    if (!report?.feedbackItems) return null;
    return report.feedbackItems.find(item => item.original.toLowerCase() === userMessage.toLowerCase());
  };
  
  const handleDownload = async () => {
    if (!reportRef.current || !user) return;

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
    }
  };

  const handleBack = () => {
    if (searchParams.get('from') === 'history') {
      router.push('/learning-history');
    } else {
      router.push('/learning');
    }
  }

  if (!conversation) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        {error ? (
          <>
            <MessageSquareWarning className="h-12 w-12 text-destructive mb-4" />
            <h1 className="text-2xl font-bold text-destructive">Error</h1>
            <p className="text-muted-foreground">{error}</p>
            <Button onClick={handleBack} className="mt-4">
              <ArrowLeft className="mr-2" /> Back
            </Button>
          </>
        ) : (
          <p>Loading report...</p>
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between print:hidden mb-6">
            <h1 className="text-3xl font-bold tracking-tight">Conversation Report</h1>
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
            <CardTitle>Overall Feedback</CardTitle>
            <CardDescription>A summary of your performance in the '{conversation.scenarioTitle}' scenario.</CardDescription>
          </CardHeader>
          <CardContent>
            {report ? (
              <p className="text-base leading-relaxed">{report.overallFeedback}</p>
            ) : (
              <p className="text-muted-foreground">Overall feedback is being generated...</p>
            )}
          </CardContent>
        </Card>

        <Card className="print:shadow-none print:border-none">
            <CardHeader>
                <CardTitle>Detailed Analysis</CardTitle>
                <CardDescription>Here's a turn-by-turn breakdown of your conversation.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                {conversation.history.filter((m: Message) => m.role === 'user' || m.role === 'model').map((msg: Message, index: number) => {
                    if (msg.role === 'model') {
                         return (
                            <div key={index} className="flex justify-start">
                                <div className="rounded-lg border p-3 max-w-[75%] bg-muted">
                                    <p className="text-base">{msg.content}</p>
                                </div>
                            </div>
                        );
                    }

                    // msg.role === 'user'
                    const feedback = getFeedbackForMessage(msg.content);
                    return (
                       <div key={index} className="flex justify-end">
                            <div className="w-full md:w-3/4 lg:w-2/3">
                                <div className="rounded-lg border p-3 max-w-[100%] bg-primary text-primary-foreground mb-2">
                                <p className="text-base">{msg.content}</p>
                                </div>
                                {report && !feedback && <div className="p-3 mt-2 text-sm rounded-md bg-gray-50 border border-gray-200 text-gray-800">Processing feedback...</div>}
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
                    )
                })}
            </CardContent>
        </Card>
      </div>
    </div>
  );
}

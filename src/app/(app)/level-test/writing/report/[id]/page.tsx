
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, getDoc, DocumentData, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, MessageSquareWarning, Download, BrainCircuit, Send } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { useLoading } from '@/contexts/loading-context';
import { generateWritingAssessment } from '@/ai/flows/generate-writing-assessment-flow';
import { WritingAssessmentOutput } from '@/ai/flows/types';

export default function WritingReportPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { user, reloadUser } = useAuth();
  const { withLoading } = useLoading();
  const [submission, setSubmission] = useState<DocumentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);


  const reportId = params.id as string;
  const studentId = searchParams.get('studentId'); 
  const targetUserId = studentId || user?.uid;

  const fetchReport = useCallback(async () => {
    if (!targetUserId || !reportId) return;
    
    withLoading(async () => {
      try {
        const submissionDocRef = doc(db, `users/${targetUserId}/writingTests`, reportId);
        const submissionDoc = await getDoc(submissionDocRef);

        if (!submissionDoc.exists()) {
          setError('Writing test submission not found.');
          setIsLoading(false);
          return;
        }
        
        const submissionData = submissionDoc.data();
        setSubmission(submissionData);

      } catch (err) {
        console.error('Error fetching or generating report:', err);
        setError('Failed to load the report.');
      } finally {
        setIsLoading(false);
      }
    });
  }, [reportId, targetUserId, withLoading]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);
  
  const handleDownload = async () => {
    if (!reportRef.current || !user) return;
    
    await withLoading(async () => {
      setIsDownloading(true);
      try {
        const canvas = await html2canvas(reportRef.current, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');
        const now = new Date();
        const fileName = `${format(now, 'yyyyMMdd_HHmm')}_${user.displayName || 'user'}_writing_report.pdf`;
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
    });
  };

  const handleRetakeRequest = async () => {
      if (!user?.uid) return;
       await withLoading(async () => {
        setIsRequesting(true);
        try {
            const userDocRef = doc(db, "users", user.uid);
            await updateDoc(userDocRef, {
                retakeRequestStatus: 'pending',
                retakeRequestDate: Timestamp.now(),
            });
            await reloadUser();
        } catch (error) {
            console.error("Error requesting retake:", error);
        } finally {
            setIsRequesting(false);
        }
      });
  };
  
  const renderRetakeFooter = () => {
    if (studentId) return null; // Teachers/admins don't see retake button on student reports

    const status = user?.retakeRequestStatus;

    switch(status) {
        case 'pending':
          return <p className="text-sm text-muted-foreground">Your request to retake the test is pending approval.</p>;
        case 'declined':
          return (
            <div className='flex flex-col items-center gap-2'>
              <p className="text-sm text-destructive">Your retake request was declined.</p>
              <Button onClick={handleRetakeRequest} disabled={isRequesting}>
                {isRequesting ? <Loader2 className='mr-2 h-4 w-4 animate-spin' /> : <Send className='mr-2 h-4 w-4' />}
                Request Again
              </Button>
            </div>
          );
        default: // 'none', 'approved', or undefined
          return (
            <Button onClick={handleRetakeRequest} disabled={isRequesting}>
              {isRequesting ? <Loader2 className='mr-2 h-4 w-4 animate-spin' /> : <Send className='mr-2 h-4 w-4' />}
              Request Retake
            </Button>
          );
      }
  }


  if (isLoading) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <h1 className="text-2xl font-bold">Loading Your Report...</h1>
        <p className="text-muted-foreground">Please wait a moment.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <MessageSquareWarning className="h-12 w-12 text-destructive mb-4" />
        <h1 className="text-2xl font-bold text-destructive">Error</h1>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={() => router.push('/learning-history')} className="mt-4">
          <ArrowLeft className="mr-2" /> Back to History
        </Button>
      </div>
    );
  }

  if (!submission) {
    return (
        <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
            <MessageSquareWarning className="h-12 w-12 text-destructive mb-4" />
            <h1 className="text-2xl font-bold text-destructive">Error</h1>
            <p className="text-muted-foreground">Failed to load the report.</p>
            <Button onClick={() => router.push('/learning-history')} className="mt-4">
            <ArrowLeft className="mr-2" /> Back to History
            </Button>
        </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between print:hidden mb-6">
            <h1 className="text-3xl font-bold tracking-tight">Writing Test Report</h1>
            <div className="flex gap-2">
                <Button variant="outline" onClick={() => router.back()}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                </Button>
                <Button onClick={handleDownload} disabled={isDownloading}>
                    {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Download className="mr-2 h-4 w-4" />}
                    Download
                </Button>
            </div>
        </div>
      <div className="space-y-6" ref={reportRef}>
        <Card className="print:shadow-none print:border-none">
          <CardHeader className="text-center">
            <BrainCircuit className="mx-auto h-16 w-16 text-primary" />
            <CardTitle className="text-3xl">Test Submitted</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-2">
             <p className="text-muted-foreground">Your Estimated Level</p>
             <p className="text-5xl font-bold text-primary">(Unknown)</p>
             <p className="text-xs text-muted-foreground pt-2">AI assessment will be available soon.</p>
          </CardContent>
          <CardFooter className="flex-col gap-4">
            {renderRetakeFooter()}
          </CardFooter>
        </Card>

        <Card className="print:shadow-none print:border-none">
            <CardHeader>
                <CardTitle>Detailed Review</CardTitle>
                <CardDescription>Here is a copy of your submission.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
                {submission.questions.map((question: any, index: number) => {
                    const userAnswer = submission.answers[question.id] || "";
                    const selectedPromptType = submission.selectedEssayPrompts?.[question.id];
                    const selectedPrompt = question.essayPrompts?.find((p: any) => p.type === selectedPromptType);

                    return (
                        <div key={index}>
                            <h3 className="font-bold text-lg mb-2">{question.order}. {question.text}</h3>
                            
                            {question.type === 'essay' && selectedPrompt && (
                                <div className="mb-4 p-3 border rounded-md bg-blue-50 border-blue-200">
                                    <p className="text-sm font-semibold text-blue-800">Topic: {selectedPrompt.type}</p>
                                    <p className="text-sm text-blue-700">{selectedPrompt.prompt}</p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <h4 className="font-semibold text-muted-foreground">Your Answer</h4>
                                <div className="p-4 border rounded-md bg-muted/50 min-h-[100px] whitespace-pre-wrap">
                                    {userAnswer || <span className="text-muted-foreground italic">Not answered</span>}
                                </div>
                            </div>
                            {index < submission.questions.length - 1 && <Separator className="my-8"/>}
                        </div>
                    );
                })}
            </CardContent>
        </Card>
      </div>
    </div>
  );
}

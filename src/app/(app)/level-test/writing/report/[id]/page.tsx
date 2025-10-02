
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, getDoc, DocumentData, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { generateWritingAssessment } from '@/ai/flows/generate-writing-assessment-flow';
import { WritingAssessmentOutput, type QuestionWithAnswer } from '@/ai/flows/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, ArrowLeft, MessageSquareWarning, Download, Star } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useLoading } from '@/contexts/loading-context';

export default function WritingReportPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { withLoading } = useLoading();
  const [assessment, setAssessment] = useState<WritingAssessmentOutput | null>(null);
  const [submission, setSubmission] = useState<DocumentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

        if (submissionData.assessment) {
          setAssessment(submissionData.assessment);
        } else {
          const questions: QuestionWithAnswer[] = submissionData.questions.map((q: any) => ({
              ...q,
              userAnswer: submissionData.answers[q.id] || "",
          }));

          const generatedAssessment = await generateWritingAssessment({
            questions,
          });
          
          if (!generatedAssessment) {
              throw new Error("AI assessment returned null or undefined.");
          }

          setAssessment(generatedAssessment);
          await updateDoc(submissionDocRef, { assessment: generatedAssessment });
        }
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
  };
  
  const getScoreColor = (score: number) => {
    if (score >= 4) return "text-green-500";
    if (score >= 3) return "text-blue-500";
    if (score >= 2) return "text-orange-500";
    return "text-red-500";
  }

  if (isLoading) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <h1 className="text-2xl font-bold">Generating Your Report...</h1>
        <p className="text-muted-foreground">Please wait a moment. The AI is assessing your writing.</p>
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

  if (!submission || !assessment) {
    return null; // Should be handled by loading/error states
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
          <CardHeader>
            <CardTitle>Overall Assessment</CardTitle>
            <CardDescription>A summary of your performance on the writing test.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             <div className="text-center">
                <p className="text-muted-foreground">Overall Score</p>
                <p className={`text-5xl font-bold ${getScoreColor(assessment.overallScore)}`}>{assessment.overallScore.toFixed(1)} / 5.0</p>
                 <Progress value={assessment.overallScore * 20} className="mt-2 h-3" />
            </div>
            <Separator />
            <p className="text-base leading-relaxed">{assessment.overallFeedback}</p>
          </CardContent>
        </Card>

        <Card className="print:shadow-none print:border-none">
            <CardHeader>
                <CardTitle>Detailed Analysis</CardTitle>
                <CardDescription>Here's a question-by-question breakdown of your test.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
                {assessment.assessments.map((item, index) => {
                    const question = submission.questions[index];
                    return (
                        <div key={index}>
                            <h3 className="font-bold text-lg mb-2">{question.order}. {question.text}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-4">
                                    <h4 className="font-semibold text-muted-foreground">Your Answer</h4>
                                    <div className="p-4 border rounded-md bg-muted/50 min-h-[150px] whitespace-pre-wrap">
                                        {submission.answers[question.id] || <span className="text-muted-foreground italic">Not answered</span>}
                                    </div>
                                </div>
                                 <div className="space-y-4">
                                     <h4 className="font-semibold text-muted-foreground">AI Feedback</h4>
                                    <div className="p-4 border rounded-md bg-background">
                                        <div className="grid grid-cols-2 gap-4 text-center mb-4">
                                            <div>
                                                <p className="font-bold text-lg">{item.scores.grammar.toFixed(1)}</p>
                                                <p className="text-xs text-muted-foreground">Grammar</p>
                                            </div>
                                            <div>
                                                <p className="font-bold text-lg">{item.scores.vocabulary.toFixed(1)}</p>
                                                <p className="text-xs text-muted-foreground">Vocabulary</p>
                                            </div>
                                             <div>
                                                <p className="font-bold text-lg">{item.scores.clarity.toFixed(1)}</p>
                                                <p className="text-xs text-muted-foreground">Clarity</p>
                                            </div>
                                             <div>
                                                <p className="font-bold text-lg">{item.scores.coherence.toFixed(1)}</p>
                                                <p className="text-xs text-muted-foreground">Coherence</p>
                                            </div>
                                        </div>
                                        <Separator />
                                        <p className="mt-4 text-sm">{item.feedback}</p>
                                    </div>
                                </div>
                            </div>
                            {index < assessment.assessments.length - 1 && <Separator className="my-8"/>}
                        </div>
                    );
                })}
            </CardContent>
        </Card>
      </div>
    </div>
  );
}

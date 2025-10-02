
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
import { Loader2, ArrowLeft, MessageSquareWarning, Download, BrainCircuit, Send, FileText, Star } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { useLoading } from '@/contexts/loading-context';
import { generateWritingAssessment } from '@/ai/flows/generate-writing-assessment-flow';
import type { QuestionWithAnswer, WritingAssessmentOutput, AssessmentScores } from '@/ai/flows/types';
import { Progress } from '@/components/ui/progress';

const ScoreBar = ({ score, label }: { score: number, label: string }) => (
    <div className="w-full">
        <div className="flex justify-between items-center mb-1">
            <span className="text-sm font-medium text-muted-foreground">{label}</span>
            <span className="text-sm font-bold">{score} / 5</span>
        </div>
        <Progress value={score * 20} className="h-2" />
    </div>
);

export default function WritingReportPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { user, loading, reloadUser } = useAuth();
  const { withLoading } = useLoading();
  const [submission, setSubmission] = useState<DocumentData | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);


  const reportId = params.id as string;
  const studentId = searchParams.get('studentId'); 
  const targetUserId = studentId || user?.uid;

  const fetchReport = useCallback(async () => {
    if (!targetUserId || !reportId) return;
    
    await withLoading(async () => {
      try {
        const submissionDocRef = doc(db, `users/${targetUserId}/writingTests`, reportId);
        const submissionDoc = await getDoc(submissionDocRef);

        if (!submissionDoc.exists()) {
          setError('Writing test submission not found.');
          return;
        }
        
        let submissionData = submissionDoc.data();
        setSubmission(submissionData); // Render basic report first

        if (!submissionData.assessment) {
            setIsGenerating(true);
            try {
              const questionsWithAnswers: QuestionWithAnswer[] = submissionData.questions.map((q: any) => ({
                  ...q,
                  userAnswer: submissionData.answers[q.id] || "",
              }));

              const assessmentResult = await generateWritingAssessment({ questions: questionsWithAnswers });
              
              await updateDoc(submissionDocRef, { assessment: assessmentResult });
              
              const userDocRef = doc(db, "users", targetUserId);
              await updateDoc(userDocRef, { writingScore: assessmentResult.overallScore });
              
              setSubmission(prev => prev ? { ...prev, assessment: assessmentResult } : null);
              
              if (targetUserId === user?.uid) {
                  await reloadUser();
              }
            } catch (aiError) {
                console.error("AI assessment generation failed:", aiError);
                // Don't block the UI, just log the error. The user can still see their submission.
            } finally {
                setIsGenerating(false);
            }
        }

      } catch (err) {
        console.error('Error fetching or generating report:', err);
        setError('Failed to load or generate the report.');
        setIsGenerating(false);
      }
    });
  }, [reportId, targetUserId, withLoading, user?.uid, reloadUser]);

  useEffect(() => {
    if (loading) return;
    fetchReport();
  }, [fetchReport, loading]);
  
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
                'retakeRequests.writing': {
                    status: 'pending',
                    date: Timestamp.now()
                }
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

    const writingRetakeStatus = user?.retakeRequests?.writing?.status;

    switch(writingRetakeStatus) {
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
    return null; // The global loader is active while submission is null
  }
  
  const assessment: WritingAssessmentOutput | null = submission.assessment;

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
            {assessment ? <BrainCircuit className="mx-auto h-16 w-16 text-primary" /> : <FileText className="mx-auto h-16 w-16 text-muted-foreground" />}
            <CardTitle className="text-3xl">{assessment ? 'Assessment Complete' : 'Test Submitted'}</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-2">
             <p className="text-muted-foreground">Overall Score</p>
             {assessment ? (
                <p className="text-5xl font-bold text-primary">{assessment.overallScore.toFixed(1)}</p>
             ) : (
                <p className="text-5xl font-bold text-primary">(Unknown)</p>
             )}
             
             {isGenerating && (
                <div className='flex items-center justify-center gap-2 pt-2'>
                    <Loader2 className="h-4 w-4 animate-spin"/>
                    <p className="text-sm text-muted-foreground">AI assessment is in progress...</p>
                </div>
             )}
             {!assessment && !isGenerating && (
                 <p className="text-xs text-muted-foreground pt-2">AI assessment will be available soon.</p>
             )}
          </CardContent>
          <CardFooter className="flex-col gap-4">
            {renderRetakeFooter()}
          </CardFooter>
        </Card>

        {assessment ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Overall Feedback</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="leading-relaxed">{assessment.overallFeedback}</p>
              </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Detailed Review</CardTitle>
                    <CardDescription>Here is a question-by-question breakdown of your submission and the AI's feedback.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                    {submission.questions.map((question: any, index: number) => {
                        const userAnswer = submission.answers[question.id] || "";
                        const selectedPromptType = submission.selectedEssayPrompts?.[question.id];
                        const selectedPrompt = question.essayPrompts?.find((p: any) => p.type === selectedPromptType);
                        const itemAssessment = assessment.assessments[index];

                        return (
                            <div key={index}>
                                <h3 className="font-bold text-lg mb-2">{question.order}. {question.text}</h3>
                                
                                {question.type === 'essay' && selectedPrompt && (
                                    <div className="mb-4 p-3 border rounded-md bg-blue-50 border-blue-200">
                                        <p className="text-sm font-semibold text-blue-800">Topic: {selectedPrompt.type}</p>
                                        <p className="text-sm text-blue-700">{selectedPrompt.prompt}</p>
                                    </div>
                                )}

                                <div className="space-y-2 mb-4">
                                    <h4 className="font-semibold text-muted-foreground">Your Answer</h4>
                                    <div className="p-4 border rounded-md bg-muted/50 min-h-[100px] whitespace-pre-wrap">
                                        {userAnswer || <span className="text-muted-foreground italic">Not answered</span>}
                                    </div>
                                </div>

                                {itemAssessment && (
                                  <div className="space-y-4">
                                      <h4 className="font-semibold text-muted-foreground">AI Assessment</h4>
                                      <div className="p-4 border rounded-md space-y-4">
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                              <ScoreBar score={itemAssessment.scores.grammar} label="Grammar" />
                                              <ScoreBar score={itemAssessment.scores.vocabulary} label="Vocabulary" />
                                              <ScoreBar score={itemAssessment.scores.clarity} label="Clarity" />
                                              <ScoreBar score={itemAssessment.scores.coherence} label="Coherence" />
                                          </div>
                                          <Separator />
                                           <div>
                                              <div className="flex items-center gap-2 mb-2">
                                                <Star className="h-5 w-5 text-yellow-500 fill-yellow-400" />
                                                <p className="font-bold">Feedback</p>
                                              </div>
                                              <p className="text-sm leading-relaxed">{itemAssessment.feedback}</p>
                                           </div>
                                      </div>
                                  </div>
                                )}
                                {index < submission.questions.length - 1 && <Separator className="my-8"/>}
                            </div>
                        );
                    })}
                </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Your Submission</CardTitle>
              <CardDescription>Your answers have been submitted. AI assessment is pending.</CardDescription>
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
                          <div className="space-y-2 mb-4">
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
        )}
      </div>
    </div>
  );
}

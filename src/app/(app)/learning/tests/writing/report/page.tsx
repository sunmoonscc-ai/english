
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, DocumentData, setDoc, Timestamp, getDoc } from 'firebase/firestore';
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
import { ArrowLeft, MessageSquareWarning, Download, BrainCircuit, Send, FileText, Star, Wand, AlertTriangle, ListChecks } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import type { WritingAssessmentOutput } from '@/ai/flows/types';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { User } from '@/components/auth-provider';
import { cn } from '@/lib/utils';

const ScoreBar = ({ score, label }: { score: number, label: string }) => (
    <div className="w-full">
        <div className="flex justify-between items-center mb-1">
            <span className="text-sm font-medium text-muted-foreground">{label}</span>
            <span className="text-sm font-bold">{score} / 100</span>
        </div>
        <Progress value={score} className="h-2" />
    </div>
);

const FeedbackCard = ({ title, content, icon }: { title: string; content: string[] | string; icon: React.ElementType }) => {
  const Icon = icon;
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {Array.isArray(content) ? (
          <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
            {content.map((item, i) => <li key={i}>{item}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{content}</p>
        )}
      </CardContent>
    </Card>
  );
};


export default function WritingLearningReportPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, reloadUser } = useAuth();
  const [submission, setSubmission] = useState<DocumentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const studentId = searchParams.get('studentId'); 
  const [targetUser, setTargetUser] = useState<User | null>(null);

  useEffect(() => {
    if (loading || !user) return;

    const initializeUser = async () => {
      if (studentId && user?.uid !== studentId) {
          const studentDocRef = doc(db, 'users', studentId);
          const studentDoc = await getDoc(studentDocRef);
          if (studentDoc.exists()) {
              setTargetUser({ uid: studentDoc.id, ...studentDoc.data() } as User);
          } else {
              setError('Student not found.');
          }
      } else {
          setTargetUser(user);
      }
    };
    initializeUser();
  }, [user, loading, studentId]);

  useEffect(() => {
    if (targetUser) {
        if (targetUser.writingTest) {
            setSubmission(targetUser.writingTest);
        } else {
            setError('Writing test submission not found.');
        }
    }
  }, [targetUser]);
  
  const handleDownload = async () => {
    if (!reportRef.current || !targetUser) return;
    
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const now = new Date();
      const fileName = `${format(now, 'yyyyMMdd_HHmm')}_${targetUser.displayName || 'user'}_writing_report.pdf`;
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

  const handleRetakeRequest = async () => {
      if (!user?.uid) return;
      try {
          const userDocRef = doc(db, "users", user.uid);
          await setDoc(userDocRef, {
            retakeRequests: {
              ...user.retakeRequests,
              writing: {
                status: 'pending',
                date: Timestamp.now()
              }
            }
          }, { merge: true });
          await reloadUser();
          toast({
            title: "Request Sent",
            description: "Your request to retake the test has been sent to the administrator."
          });
      } catch (error) {
          console.error("Error requesting retake:", error);
           toast({
            variant: "destructive",
            title: "Error",
            description: "Failed to send your request. Please try again."
          });
      }
  };

  const handleBack = () => {
    const from = searchParams.get('from');
    router.push(from === 'history' ? '/learning-history' : '/learning/tests');
  }
  
  const renderRetakeFooter = () => {
    if (studentId || !user) return null; 

    const writingRetakeStatus = user.retakeRequests?.writing?.status;

    switch(writingRetakeStatus) {
        case 'pending':
          return <p className="text-sm text-muted-foreground">Your request to retake the test is pending approval.</p>;
        case 'declined':
          return (
            <div className='flex flex-col items-center gap-2'>
              <p className="text-sm text-destructive">Your retake request was declined.</p>
              <Button onClick={handleRetakeRequest}>
                <Send className='mr-2 h-4 w-4' />
                Request Again
              </Button>
            </div>
          );
        default: // 'none', 'approved', or undefined
          return (
            <Button onClick={handleRetakeRequest}>
              <Send className='mr-2 h-4 w-4' />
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
        <Button onClick={handleBack} className="mt-4">
          <ArrowLeft className="mr-2" /> Back
        </Button>
      </div>
    );
  }

  if (loading || !submission || !targetUser) {
    return null; 
  }
  
  const assessment: WritingAssessmentOutput | null = submission.assessment;

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between print:hidden mb-6">
            <h1 className="text-3xl font-bold tracking-tight">Writing Test Report</h1>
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
          <CardHeader className="text-center">
            {assessment ? <BrainCircuit className="mx-auto h-16 w-16 text-primary" /> : <FileText className="mx-auto h-16 w-16 text-muted-foreground" />}
            <CardTitle className="text-3xl">{assessment ? 'Assessment Complete' : 'Test Submitted'}</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-2">
             <p className="text-muted-foreground">Estimated CEFR Level</p>
             {assessment ? (
                <>
                    <p className="text-6xl font-bold text-primary">{assessment.cefrLevel}</p>
                    <p className="text-sm text-muted-foreground pt-2 max-w-xl mx-auto">{assessment.cefrLevelDescription}</p>
                </>
             ) : (
                <p className="text-5xl font-bold text-primary">(Processing...)</p>
             )}
             
             {!assessment && (
                 <p className="text-xs text-muted-foreground pt-2">AI assessment is being generated. Please check back shortly.</p>
             )}
          </CardContent>
          <CardFooter className="flex-col gap-4">
            {renderRetakeFooter()}
          </CardFooter>
        </Card>

        {assessment ? (
          <div className='space-y-6'>
            <Card>
              <CardHeader>
                <CardTitle>Detailed Scores</CardTitle>
                <CardDescription>Here is a breakdown of your score across different categories.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                      <ScoreBar score={assessment.relevanceToTopic.score} label="Relevance to Topic" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.relevanceToTopic.comment}</p>
                      
                      <ScoreBar score={assessment.grammarAndVocabulary.score} label="Grammar & Vocabulary" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.grammarAndVocabulary.comment}</p>

                      <ScoreBar score={assessment.organizationAndStructure.score} label="Organization & Structure" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.organizationAndStructure.comment}</p>

                      <ScoreBar score={assessment.contentQuality.score} label="Content Quality" />
                       <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.contentQuality.comment}</p>
                  </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <FeedbackCard title="Strengths" content={assessment.strengths} icon={Star} />
                <FeedbackCard title="Areas for Improvement" content={assessment.areasForImprovement} icon={Wand} />
            </div>

            {assessment.grammarAndVocabulary.errors.length > 0 &&
                <FeedbackCard title="Major Errors" content={assessment.grammarAndVocabulary.errors} icon={AlertTriangle} />
            }
            
            <FeedbackCard title="Suggestions" content={assessment.suggestions} icon={ListChecks} />

            <Card>
                <CardHeader>
                    <CardTitle>Your Submission</CardTitle>
                    <CardDescription>Here is the submission that was evaluated.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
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
                                    <div className="p-4 border rounded-md bg-muted/50 min-h-[100px] whitespace-pre-wrap">
                                        {userAnswer || <span className="text-muted-foreground italic">Not answered</span>}
                                    </div>
                                </div>
                                {index < submission.questions.length - 1 && <Separator className="my-6"/>}
                            </div>
                        );
                    })}
                </CardContent>
            </Card>
          </div>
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

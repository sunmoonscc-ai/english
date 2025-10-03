
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Download, BrainCircuit, MessageSquareWarning, Star, Wand, AlertTriangle, ListChecks } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { Progress } from '@/components/ui/progress';
import type { ConversationReportOutput } from '@/ai/flows/types';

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

export default function ConversationReportPage() {
  const router = useRouter();
  const params = useParams();
  const { user, loading } = useAuth();
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const { id } = params;

  useEffect(() => {
    if (loading || !user || !id) return;

    const fetchReport = async () => {
      try {
        const reportDocRef = doc(db, 'users', user.uid, 'rolePlayHistory', id as string);
        const reportDoc = await getDoc(reportDocRef);

        if (reportDoc.exists()) {
          setReport(reportDoc.data());
        } else {
          setError('Conversation report not found.');
        }
      } catch (e) {
        console.error("Error fetching report:", e);
        setError('Failed to load the report.');
      }
    };

    fetchReport();
  }, [user, loading, id]);

  const handleDownload = async () => {
    if (!reportRef.current || !user) return;
    
    try {
      const canvas = await html2canvas(reportRef.current, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const now = new Date();
      const fileName = `role_play_report_${format(now, 'yyyyMMdd_HHmm')}.pdf`;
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

  if (loading || (!report && !error)) {
    return null; // Or a loading spinner
  }

  if (error) {
    return (
      <div className="container mx-auto flex flex-col items-center justify-center p-8 text-center h-full">
        <MessageSquareWarning className="h-12 w-12 text-destructive mb-4" />
        <h1 className="text-2xl font-bold text-destructive">Error</h1>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={() => router.push('/learning')} className="mt-4">
          <ArrowLeft className="mr-2" /> Back to Learning
        </Button>
      </div>
    );
  }

  const assessment: ConversationReportOutput | null = report?.report;
  const totalScore = assessment ? (assessment.fluency.score + assessment.grammarAndVocabulary.score + assessment.pronunciation.score + assessment.taskAchievement.score) / 4 : 0;

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="flex items-center justify-between print:hidden mb-6">
        <h1 className="text-3xl font-bold tracking-tight">Role-Play Report</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push('/learning')}>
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
            <BrainCircuit className="mx-auto h-16 w-16 text-primary" />
            <CardTitle className="text-3xl">Conversation Analysis</CardTitle>
            <CardDescription>{report.scenario}</CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-2">
            <p className="text-muted-foreground">Overall Score</p>
            <p className="text-6xl font-bold text-primary">{Math.round(totalScore)}</p>
            <p className="text-sm text-muted-foreground pt-2 max-w-xl mx-auto">{assessment?.overallFeedback}</p>
          </CardContent>
        </Card>

        {assessment ? (
          <div className='space-y-6'>
            <Card>
              <CardHeader>
                <CardTitle>Detailed Scores</CardTitle>
                <CardDescription>Here is a breakdown of your performance.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                      <ScoreBar score={assessment.fluency.score} label="Fluency" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.fluency.comment}</p>
                      
                      <ScoreBar score={assessment.grammarAndVocabulary.score} label="Grammar & Vocabulary" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.grammarAndVocabulary.comment}</p>

                      <ScoreBar score={assessment.pronunciation.score} label="Pronunciation" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.pronunciation.comment}</p>

                      <ScoreBar score={assessment.taskAchievement.score} label="Task Achievement" />
                      <p className="md:col-span-2 text-sm text-muted-foreground -mt-2">{assessment.taskAchievement.comment}</p>
                  </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <FeedbackCard title="Suggestions for Improvement" content={assessment.suggestions} icon={Wand} />
                {assessment.grammarAndVocabulary.errors.length > 0 ? (
                    <FeedbackCard title="Corrections" content={assessment.grammarAndVocabulary.errors} icon={AlertTriangle} />
                ) : (
                    <FeedbackCard title="Corrections" content={["No major errors were found. Great job!"]} icon={Star} />
                )}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Conversation Transcript</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {report.history.map((msg: any, index: number) => (
                        <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-xl p-3 rounded-lg ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                                <p className="font-bold text-sm capitalize">{msg.role === 'model' ? 'Barista' : 'You'}</p>
                                <p>{msg.content}</p>
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>
          </div>
        ) : <p>Loading assessment...</p>}
      </div>
    </div>
  );
}


"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Timer, Mic, Send, User as UserIcon } from 'lucide-react';
import { generateConversationFeedback } from '@/ai/flows/conversation-feedback-flow';
import type { ConversationTurn } from '@/ai/flows/types';
import { Progress } from "@/components/ui/progress";
import { cn } from '@/lib/utils';
import type { Scenario } from '@/app/(app)/learning/manage/role-play-speaking/page';
import { speechToText } from '@/ai/flows/speech-to-text-flow';

const ConversationPlayer = ({ scenario, stream }: { scenario: Scenario, stream: MediaStream }) => {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const conversationEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  const totalTime = scenario.timeLimit || 60;

  const scrollToBottom = () => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };
  
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    
    if (audioChunksRef.current.length > 0) {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      audioChunksRef.current = [];
      return audioBlob;
    }
    return null;
  }, []);

  const handleStopAndTranscribe = useCallback(async () => {
    const audioBlob = stopRecording();
    if (!audioBlob) return;
    
    setIsTranscribing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        const { text } = await speechToText({ audioDataUri: base64Audio });
        
        if (text.trim()) {
           setConversation(prev => [...prev, { speaker: 'User', text }]);
        }
        setIsTranscribing(false);
      };
    } catch (error) {
      console.error("Transcription failed:", error);
      toast({ variant: "destructive", title: "Transcription Error", description: "Could not process audio." });
      setIsTranscribing(false);
    }
  }, [stopRecording, toast]);
  
  const handleToggleRecording = () => {
    if (isRecording) {
      // This button now only starts, stop is via the send button.
      return;
    }

    if (!stream) return;
    setIsRecording(true);
    
    mediaRecorderRef.current = new MediaRecorder(stream);
    audioChunksRef.current = [];
    
    mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
        }
    };
    
    mediaRecorderRef.current.start();
  };

  const handleSubmit = useCallback(async () => {
    if (isSubmitting) return;
    stopRecording();
    setIsSubmitting(true);
    
    const userHasResponded = conversation.some(turn => turn.speaker === 'User');

    if (!userHasResponded) {
        toast({
            variant: "destructive",
            title: "Time's Up!",
            description: "No responses were recorded. Returning to scenarios.",
        });
        router.push('/learning/tests/role-play/speaking');
        return;
    }

    try {
        const assessmentResult = await generateConversationFeedback({ 
          title: scenario.title,
          description: scenario.description,
          conversation: conversation
        });
        
        const finalResult = {
            type: 'role-play-speaking',
            title: `${scenario.title} Role-Play (Speaking)`,
            date: Timestamp.now(),
            conversation: conversation,
            assessment: assessmentResult,
        };

        if (!user) {
            toast({ variant: "destructive", title: "Authentication Error", description: "You must be logged in to submit." });
            setIsSubmitting(false);
            return;
        }

        const historyCollectionRef = collection(db, "users", user.uid, "learningHistory");
        const newHistoryDocRef = await addDoc(historyCollectionRef, finalResult);
        
        toast({ title: "Success!", description: "Your conversation has been submitted and assessed." });
        router.push(`/learning/tests/role-play/speaking/report?historyId=${newHistoryDocRef.id}`);

    } catch (error) {
       console.error("Role-Play submission failed:", error);
       toast({ variant: "destructive", title: "Submission Failed", description: "An error occurred. Please try again." });
       setIsSubmitting(false);
    }
  }, [user, router, toast, isSubmitting, scenario, conversation, stopRecording]);
  
  useEffect(() => {
    setTimeLeft(totalTime);
  }, [totalTime]);
  
  useEffect(() => {
    if (timeLeft === null) return;
    if (timeLeft <= 0) {
      if (!isSubmitting) {
        handleSubmit();
      }
      return;
    }

    const timer = setTimeout(() => {
      setTimeLeft(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [timeLeft, handleSubmit, isSubmitting]);

   useEffect(() => {
    scrollToBottom();
  }, [conversation]);
  
  useEffect(() => {
    return () => {
      stopRecording();
    }
  }, [stopRecording]);

  const timeProgress = timeLeft !== null ? (timeLeft / totalTime) * 100 : 100;
  
  const getDynamicTimeClass = () => {
    if (timeLeft === null) return { text: "text-green-500", bg: "bg-green-500" };
    const percentageLeft = (timeLeft / totalTime);
    if (percentageLeft < 0.34) return { text: "text-red-500", bg: "bg-red-500" };
    if (percentageLeft < 0.67) return { text: "text-orange-500", bg: "bg-orange-500" };
    return { text: "text-green-500", bg: "bg-green-500" };
  };

  const { text: timeTextColor, bg: timeBgColor } = getDynamicTimeClass();
  const isBlinking = timeLeft !== null && ((timeLeft / totalTime) < 0.1 || timeLeft < 10);
  
  const displayTime = timeLeft !== null ? `${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}` : `${Math.floor(totalTime / 60)}:${(totalTime % 60).toString().padStart(2, '0')}`;

  return (
    <Card>
        <CardHeader>
            <div className="flex justify-between items-center mb-2">
                <CardTitle className="text-2xl">{scenario.title} Role-Play (Speaking)</CardTitle>
                <div className={cn("flex items-center gap-2 font-bold text-lg", timeTextColor)}>
                    <Timer className={cn("h-5 w-5", { "animate-ping": isBlinking })}/>
                    <span>{displayTime}</span>
                </div>
            </div>
            <Progress value={timeProgress} className="h-2" indicatorClassName={timeBgColor} />
             <CardDescription className="mt-2">
                Press the Mic button to start recording, and the Send button to stop and transcribe.
            </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 min-h-[300px] max-h-[400px] overflow-y-auto pr-4">
            {conversation.map((turn, index) => (
                 <div key={index} className="flex justify-end gap-3">
                    <div className="bg-background border p-3 rounded-lg rounded-br-none max-w-[80%]">
                        <p className="font-semibold text-primary">{user?.displayName || 'You'}</p>
                        <p className="text-muted-foreground whitespace-pre-wrap">{turn.text}</p>
                    </div>
                    <div className="bg-secondary text-secondary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                        <UserIcon className="h-5 w-5"/>
                    </div>
                </div>
            ))}
            <div ref={conversationEndRef} />
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-2 pt-4">
             <div className="flex w-full items-center space-x-2">
                <Button 
                    type="button" 
                    size="icon" 
                    onClick={handleToggleRecording} 
                    disabled={isRecording || isTranscribing || isSubmitting}
                    className={cn(isRecording ? "bg-red-500 hover:bg-red-600" : "")}
                >
                    <Mic className="h-4 w-4" />
                    <span className="sr-only">Record</span>
                </Button>
                 <Button type="button" size="icon" onClick={handleStopAndTranscribe} disabled={!isRecording || isTranscribing || isSubmitting}>
                    {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span className="sr-only">Stop and Transcribe</span>
                </Button>
            </div>
             <Button variant="destructive" size="sm" onClick={handleSubmit} disabled={isSubmitting}>
                End Test
            </Button>
        </CardFooter>
    </Card>
  );
}

const TestIntroduction = ({ onStartTest, scenario }: { onStartTest: () => void, scenario: Scenario }) => {
    const router = useRouter();
    const timeLimit = scenario.timeLimit || 60;
    const { toast } = useToast();

    const handleStart = async () => {
        try {
            await navigator.mediaDevices.getUserMedia({ audio: true });
            onStartTest();
        } catch (err) {
            console.error("Microphone permission denied:", err);
            toast({
                variant: "destructive",
                title: "Microphone Required",
                description: "Please allow microphone access in your browser settings to start the test.",
            });
        }
    };
    
    return (
        <Card className="text-center">
            <CardHeader>
                <Mic className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">{scenario.title} Role-Play (Speaking)</CardTitle>
                <CardDescription>{scenario.description || 'You are about to start a speech-to-text test.'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    You will have <span className="font-bold">{timeLimit}</span> seconds to speak. Your words will be transcribed.
                </p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={handleStart} size="lg">
                    Start Test
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => router.push('/learning/tests/role-play/speaking')}>Back to Scenarios</Button>
            </CardFooter>
        </Card>
    );
};


export default function RolePlaySpeakingTestPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<'intro' | 'testing'>('intro');
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const scenarioData = searchParams.get('scenario');
    if (scenarioData) {
        try {
            const parsedScenario = JSON.parse(scenarioData);
            setScenario(parsedScenario);
        } catch(e) {
            console.error("Failed to parse scenario data", e);
            router.push('/learning/tests/role-play/speaking');
        }
    } else {
        router.push('/learning/tests/role-play/speaking');
    }

    return () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
        }
    };
  }, [searchParams, router]);

  const handleStartTest = async () => {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        setView('testing');
    } catch (err) {
        console.error("Microphone permission denied:", err);
        alert("Microphone permission is required to start the test. Please check your browser settings.");
    }
  };


  if (loading || !user || !scenario) {
    return <div className="container mx-auto p-4 md:p-8 flex items-center justify-center"><Loader2 className="mx-auto h-12 w-12 animate-spin" /></div>;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-6">
        {view === 'intro' ? (
          <TestIntroduction onStartTest={handleStartTest} scenario={scenario} />
        ) : (
          streamRef.current && <ConversationPlayer scenario={scenario} stream={streamRef.current} />
        )}
      </div>
    </div>
  );
}


"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { continueConversation } from "@/ai/flows/continue-conversation-flow";
import { generateConversationFeedback } from "@/ai/flows/conversation-feedback-flow";
import type { ConversationTurn } from "@/ai/flows/types";
import { Mic, StopCircle, Loader2, Timer, User as UserIcon, Bot } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { Scenario } from '@/app/(app)/learning/manage/role-play/page';

const ConversationPlayer = ({ scenario }: { scenario: Scenario }) => {
    const { user } = useAuth();
    const router = useRouter();
    const { toast } = useToast();
    const [conversation, setConversation] = useState<ConversationTurn[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isWaitingForAI, setIsWaitingForAI] = useState(true);
    const [timeLeft, setTimeLeft] = useState(30);
    const [isRecording, setIsRecording] = useState(false);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    
    const conversationEndRef = useRef<HTMLDivElement>(null);
    const initialized = useRef(false);
    const totalTime = 30;

    const scrollToBottom = () => {
        conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    const cleanupMedia = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            mediaRecorderRef.current.stop();
        }
        mediaRecorderRef.current = null;
    }, []);

    const handleSubmit = useCallback(async () => {
        if (isSubmitting) return;
        cleanupMedia();
        setIsSubmitting(true);
        
        const conversationToSubmit = conversation.filter(turn => turn.speaker !== 'User' || (turn.speaker === 'User' && turn.text.trim() !== ''));
        const userHasResponded = conversationToSubmit.some(turn => turn.speaker === 'User');

        if (!userHasResponded) {
            toast({ variant: "destructive", title: "Time's Up!", description: "No responses recorded. Returning to scenarios." });
            router.push('/learning/tests/role-play');
            return;
        }

        try {
            const assessmentResult = await generateConversationFeedback({ title: scenario.title, description: scenario.description, conversation: conversationToSubmit });
            const finalResult = { type: 'role-play-speaking', title: `${scenario.title} Role-Play (Speaking)`, date: Timestamp.now(), conversation: conversationToSubmit, assessment: assessmentResult };

            if (!user) throw new Error("User not authenticated");

            const historyCollectionRef = collection(db, "users", user.uid, "learningHistory");
            const newHistoryDocRef = await addDoc(historyCollectionRef, finalResult);
            
            toast({ title: "Success!", description: "Your conversation has been submitted and assessed." });
            router.push(`/learning/tests/role-play/speaking/report?historyId=${newHistoryDocRef.id}`);
        } catch (error) {
           console.error("Role-Play submission failed:", error);
           toast({ variant: "destructive", title: "Submission Failed", description: "An error occurred. Please try again." });
           setIsSubmitting(false); // Allow retry
        }
    }, [isSubmitting, cleanupMedia, conversation, user, router, toast, scenario.title, scenario.description]);

    const getNextAIQuestion = useCallback(async (currentConversation: ConversationTurn[]) => {
      setIsWaitingForAI(true);
      try {
          const userLevel = user?.level || 'A1';
          const result = await continueConversation({ title: scenario.title, description: scenario.description, conversation: currentConversation, userLevel });
          setConversation(prev => [...prev, { speaker: 'AI', text: result.nextQuestion }]);
      } catch (error) {
          console.error("AI question generation failed:", error);
          toast({ variant: "destructive", title: "AI Error", description: "Could not generate the next question." });
      } finally {
          setIsWaitingForAI(false);
      }
    }, [toast, scenario.title, scenario.description, user]);

    const handleTranscription = useCallback(async (audioBlob: Blob) => {
        if (audioBlob.size === 0) {
            if (timeLeft > 0) getNextAIQuestion(conversation);
            return;
        }

        setIsWaitingForAI(true);
        try {
            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            reader.onloadend = async () => {
                const base64Audio = reader.result as string;
                const { text } = await speechToText({ audioDataUri: base64Audio });
                
                const userTurn: ConversationTurn = { speaker: 'User', text: text || "(No speech detected)" };
                const newConversation: ConversationTurn[] = [...conversation, userTurn];
                setConversation(newConversation);
                
                if (timeLeft > 0) {
                    await getNextAIQuestion(newConversation);
                } else {
                    setIsWaitingForAI(false);
                }
            };
        } catch (error) {
            console.error("Transcription or AI response failed:", error);
            toast({ variant: "destructive", title: "Error", description: "Could not process your audio." });
            if (timeLeft > 0) {
                getNextAIQuestion(conversation);
            } else {
                setIsWaitingForAI(false);
            }
        }
    }, [conversation, getNextAIQuestion, timeLeft, toast]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            mediaRecorderRef.current.stop();
        }
    }, []);

    const startRecording = useCallback(async () => {
        if (isRecording) return;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            audioChunksRef.current = [];
            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            recorder.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                handleTranscription(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };

            recorder.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Mic access denied:", err);
            toast({ variant: "destructive", title: "Microphone permission needed" });
        }
    }, [isRecording, toast, handleTranscription]);
    
    const handleToggleRecording = () => {
        if (isRecording) {
            stopRecording();
            setIsRecording(false);
        } else {
            startRecording();
        }
    };
    
    useEffect(() => {
        if (!initialized.current) {
            initialized.current = true;
            getNextAIQuestion([]);
        }
    }, [getNextAIQuestion]);
  
    useEffect(() => {
        if (timeLeft <= 0) {
            if (!isSubmitting) handleSubmit();
            return;
        }

        const timer = setTimeout(() => {
            setTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
        }, 1000);

        return () => clearTimeout(timer);
    }, [timeLeft, isSubmitting, handleSubmit]);

    useEffect(scrollToBottom, [conversation, isWaitingForAI]);
    useEffect(() => cleanupMedia, [cleanupMedia]);

    const timeProgress = (timeLeft / totalTime) * 100;
    const getDynamicTimeClass = () => {
        if (timeProgress < 34) return { text: "text-red-500", bg: "bg-red-500" };
        if (timeProgress < 67) return { text: "text-orange-500", bg: "bg-orange-500" };
        return { text: "text-green-500", bg: "bg-green-500" };
    };
    const { text: timeTextColor, bg: timeBgColor } = getDynamicTimeClass();
    const isBlinking = timeLeft <= 10 && timeLeft > 0;

    return (
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center mb-2">
                    <CardTitle className="text-2xl">{scenario.title} Role-Play (Speaking)</CardTitle>
                    <div className={cn("flex items-center gap-2 font-bold text-lg", timeTextColor)}>
                        <Timer className={cn("h-5 w-5", { "animate-ping": isBlinking })}/>
                        <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                    </div>
                </div>
                <Progress value={timeProgress} className="h-2" indicatorClassName={timeBgColor} />
                <CardDescription className="mt-2">Press the button to speak. Press again to stop.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 min-h-[300px] max-h-[400px] overflow-y-auto pr-4">
                {conversation.map((turn, index) => (
                    <div key={index} className={cn("flex gap-3", turn.speaker === 'User' ? 'justify-end' : '')}>
                        {turn.speaker === 'AI' && <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0"><Bot className="h-5 w-5"/></div>}
                        <div className={cn("p-3 rounded-lg max-w-[80%]", turn.speaker === 'AI' ? 'bg-muted rounded-tl-none' : 'bg-background border rounded-br-none')}>
                            <p className="font-semibold text-primary">{turn.speaker === 'AI' ? scenario.title : user?.displayName || 'You'}</p>
                            <p className="text-muted-foreground whitespace-pre-wrap">{turn.text}</p>
                        </div>
                        {turn.speaker === 'User' && <div className="bg-secondary text-secondary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0"><UserIcon className="h-5 w-5"/></div>}
                    </div>
                ))}
                {isWaitingForAI && !isSubmitting && (
                    <div className="flex gap-3">
                        <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0"><Bot className="h-5 w-5"/></div>
                        <div className="bg-muted p-3 rounded-lg rounded-tl-none"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                    </div>
                )}
                <div ref={conversationEndRef} />
            </CardContent>
            <CardFooter className="flex-col items-center gap-4 pt-4">
                {isSubmitting ? (
                    <div className="flex items-center justify-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Generating Report...</div>
                ) : (
                     <Button onClick={handleToggleRecording} disabled={isWaitingForAI || timeLeft <= 0}>
                        {isRecording ? <StopCircle className="mr-2 h-5 w-5"/> : <Mic className="mr-2 h-5 w-5" />}
                        {isRecording ? 'Stop' : 'Speak'}
                    </Button>
                )}
            </CardFooter>
        </Card>
    );
}

const TestIntroduction = ({ onStartTest, scenario }: { onStartTest: () => void, scenario: Scenario }) => {
    const router = useRouter();
    return (
        <Card className="text-center">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">{scenario.title} Role-Play (Speaking)</CardTitle>
                <CardDescription>{scenario.description || 'You are about to start a conversation role-play.'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">You will have a short conversation with an AI. The total time for the interaction is <span className="font-bold">{30}</span> seconds.</p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">Start Test</Button>
                <Button variant="ghost" size="sm" onClick={() => router.push('/learning/tests/role-play')}>Back to Scenarios</Button>
            </CardFooter>
        </Card>
    );
};

export default function RolePlaySpeakingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<'intro' | 'testing'>('intro');
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const scenarioData = searchParams.get('scenario');
    let parsedScenario: Scenario | null = null;
    if (scenarioData) {
        try {
            parsedScenario = JSON.parse(scenarioData);
        } catch(e) {
            console.error("Failed to parse scenario data", e);
        }
    }
    
    setScenario(parsedScenario || { 
        id: 'cafe', 
        title: 'Cafe', 
        description: 'Practice ordering a coffee.', 
        timeLimit: 30 
    });
  }, [searchParams]);

  const handleStart = async () => {
    try {
        // Request permission early.
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Immediately stop the tracks to release the microphone until it's needed again.
        stream.getTracks().forEach(track => track.stop());
        setView('testing');
    } catch (err) {
        console.error(err);
        toast({ 
            variant: "destructive", 
            title: "Microphone permission needed",
            description: "Please allow microphone access in your browser settings to start the test."
        });
    }
  }

  if (loading || !user) {
    return <div className="container mx-auto p-4 md:p-8"><Loader2 className="mx-auto h-12 w-12 animate-spin" /></div>;
  }
  
  if (!scenario) {
      return (
           <div className="container mx-auto p-4 md:p-8">
              <Card>
                  <CardContent className="pt-6 text-center">
                      <p className="text-muted-foreground">Loading scenario...</p>
                      <Button className="mt-4" onClick={() => router.push('/learning')}>Back to Learning</Button>
                  </CardContent>
              </Card>
          </div>
      )
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-6">
        {view === 'intro' ? (
          <TestIntroduction onStartTest={handleStart} scenario={scenario} />
        ) : (
          <ConversationPlayer scenario={scenario} />
        )}
      </div>
    </div>
  );
}

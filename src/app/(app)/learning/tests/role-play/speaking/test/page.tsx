
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { collection, addDoc, Timestamp } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Timer, MessageSquare, User as UserIcon, Send } from 'lucide-react';
import { generateConversationFeedback } from '@/ai/flows/conversation-feedback-flow';
import { continueConversation } from '@/ai/flows/continue-conversation-flow';
import type { ConversationTurn } from '@/ai/flows/types';
import { Progress } from "@/components/ui/progress";
import { cn } from '@/lib/utils';
import type { Scenario } from '@/app/(app)/learning/manage/role-play-speaking/page';
import { speechToText } from '@/ai/flows/speech-to-text-flow';
import { Textarea } from '@/components/ui/textarea';

const ConversationPlayer = ({ scenario, stream }: { scenario: Scenario, stream: MediaStream }) => {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isWaitingForAI, setIsWaitingForAI] = useState(true);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  const conversationEndRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const totalTime = scenario.timeLimit || 60;
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);


  const stopRecording = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    
    setIsRecording(false);
    setIsSpeaking(false);

    if (audioChunksRef.current.length > 0) {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      audioChunksRef.current = [];
      return audioBlob;
    }
    return null;
  }, []);

  const handleTranscriptionAndContinue = useCallback(async () => {
    const audioBlob = stopRecording();
    if (!audioBlob) return;
    
    setIsTranscribing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        const { text } = await speechToText({ audioDataUri: base64Audio });
        
        setCurrentAnswer(text);
        setIsTranscribing(false);

        if (text && text.trim()) {
           // Automatically send the transcribed text
           const newConversation: ConversationTurn[] = [...conversation, { speaker: 'User', text }];
           setConversation(newConversation);
           setCurrentAnswer("");
           await getNextAIQuestion(newConversation);
        }
      };
    } catch (error) {
      console.error("Transcription failed:", error);
      toast({ variant: "destructive", title: "Transcription Error", description: "Could not process audio." });
      setIsTranscribing(false);
    }
  }, [conversation, stopRecording]);

  const startRecording = useCallback((stream: MediaStream) => {
    if (isRecording || isSubmitting || isWaitingForAI) return;

    try {
      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
      }

      if (!streamSourceRef.current) {
        streamSourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
        analyserRef.current = audioContextRef.current.createAnalyser();
        streamSourceRef.current.connect(analyserRef.current);
      }
      
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current.start();
      setIsRecording(true);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      
      mediaRecorderRef.current.onstop = () => {
        // This is handled by handleTranscriptionAndContinue
      };

      const processAudio = () => {
        if (!analyserRef.current) return;
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (const value of dataArray) sum += Math.pow(value / 128.0 - 1, 2);
        const rms = Math.sqrt(sum / dataArray.length);

        if (rms > 0.01) { // Speaking
          setIsSpeaking(true);
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
        } else { // Silence
          setIsSpeaking(false);
          if (!silenceTimerRef.current) {
            silenceTimerRef.current = setTimeout(() => {
              handleTranscriptionAndContinue();
            }, 2000);
          }
        }
        animationFrameRef.current = requestAnimationFrame(processAudio);
      };
      animationFrameRef.current = requestAnimationFrame(processAudio);

    } catch (e) {
      console.error("Failed to start recording", e);
    }
  }, [isRecording, isSubmitting, isWaitingForAI, handleTranscriptionAndContinue]);


  const scrollToBottom = () => {
    conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const getNextAIQuestion = useCallback(async (currentConversation: ConversationTurn[]) => {
      setIsWaitingForAI(true);
      try {
          const userLevel = user?.level || 'A1';
          const result = await continueConversation({ 
            title: scenario.title,
            description: scenario.description,
            conversation: currentConversation,
            userLevel,
          });
          setConversation(prev => [...prev, { speaker: 'AI', text: result.nextQuestion }]);
      } catch (error) {
          console.error("AI question generation failed:", error);
          toast({ variant: "destructive", title: "AI Error", description: "Could not generate the next question." });
          await handleSubmit(currentConversation);
      } finally {
          setIsWaitingForAI(false);
      }
  }, [user, scenario.title, scenario.description]);

  const handleSubmit = useCallback(async (finalConversation: ConversationTurn[]) => {
    if (isSubmitting) return;
    if (isRecording) stopRecording();
    setIsSubmitting(true);
    
    const conversationToSubmit = finalConversation.filter(turn => turn.speaker !== 'User' || (turn.speaker === 'User' && turn.text.trim() !== ''));
    const userHasResponded = conversationToSubmit.some(turn => turn.speaker === 'User');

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
          conversation: conversationToSubmit 
        });
        
        const finalResult = {
            type: 'role-play-speaking',
            title: `${scenario.title} Role-Play (Speaking)`,
            date: Timestamp.now(),
            conversation: conversationToSubmit,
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
  }, [user, router, toast, isSubmitting, scenario.title, scenario.description, isRecording, stopRecording]);
  
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    getNextAIQuestion([]);
  }, [getNextAIQuestion]);
  
  useEffect(() => {
    if (timeLeft === null) return;
    if (timeLeft <= 0) {
      if (!isSubmitting) {
        handleSubmit(conversation);
      }
      return;
    }

    const timer = setTimeout(() => {
      setTimeLeft(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [timeLeft, conversation, handleSubmit, isSubmitting]);

   useEffect(() => {
    scrollToBottom();
  }, [conversation, isWaitingForAI]);

  useEffect(() => {
    if (!isWaitingForAI && conversation.length > 0 && timeLeft === null) {
      setTimeLeft(totalTime);
    }
    if (!isWaitingForAI && !isSubmitting && !isRecording) {
      startRecording(stream);
    }
  }, [isWaitingForAI, conversation, timeLeft, totalTime, isSubmitting, isRecording, startRecording, stream]);
  
  useEffect(() => {
    return () => {
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.stop();
        if (streamSourceRef.current) streamSourceRef.current.disconnect();
        if (audioContextRef.current?.state !== 'closed') audioContextRef.current?.close();
    }
  }, []);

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
  
  const getMicStatus = () => {
    if (isTranscribing || isWaitingForAI || isSubmitting) {
      return { text: "Processing...", color: "bg-gray-400" };
    }
    if (isRecording && isSpeaking) {
      return { text: "Speaking...", color: "bg-green-500" };
    }
    if (isRecording && !isSpeaking) {
      return { text: "Listening...", color: "bg-blue-500" };
    }
    return { text: "Connecting...", color: "bg-gray-400" };
  };

  const micStatus = getMicStatus();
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
                The microphone is on. Start speaking to the AI. Your speech will appear below.
            </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 min-h-[300px] max-h-[400px] overflow-y-auto pr-4">
            {conversation.map((turn, index) => (
                 <div key={index} className={cn("flex gap-3", turn.speaker === 'User' ? 'justify-end' : '')}>
                     {turn.speaker === 'AI' && (
                        <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                            <MessageSquare className="h-5 w-5"/>
                        </div>
                     )}
                    <div className={cn(
                        "p-3 rounded-lg max-w-[80%]",
                        turn.speaker === 'AI' ? 'bg-muted rounded-tl-none' : 'bg-background border rounded-br-none'
                    )}>
                        <p className="font-semibold text-primary">{turn.speaker === 'AI' ? scenario.title : user?.displayName || 'You'}</p>
                        <p className="text-muted-foreground whitespace-pre-wrap">{turn.text}</p>
                    </div>
                     {turn.speaker === 'User' && (
                        <div className="bg-secondary text-secondary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                            <UserIcon className="h-5 w-5"/>
                        </div>
                     )}
                </div>
            ))}
             {isWaitingForAI && conversation.length === 0 && (
                 <div className="flex gap-3">
                    <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                        <MessageSquare className="h-5 w-5"/>
                    </div>
                    <div className="bg-muted p-3 rounded-lg rounded-tl-none">
                       <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    </div>
                </div>
            )}
            <div ref={conversationEndRef} />
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-2 pt-4">
             <div className="flex w-full items-center space-x-2">
                <div
                    className={cn(
                      "flex items-center justify-start gap-2 p-2 border rounded-md bg-muted"
                    )}
                >
                    <div className={cn("w-3 h-3 rounded-full transition-colors", micStatus.color)} />
                    <span className="text-xs text-muted-foreground">{micStatus.text}</span>
                </div>
                <Textarea
                    value={currentAnswer}
                    placeholder="Your speech will appear here..."
                    className="flex-1"
                    disabled
                />
                 <Button type="button" size="icon" onClick={() => handleSubmit(conversation)} disabled={isSubmitting}>
                    <Send className="h-4 w-4" />
                    <span className="sr-only">Submit</span>
                </Button>
            </div>
             <Button variant="destructive" size="sm" onClick={() => handleSubmit(conversation)} disabled={isSubmitting}>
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
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">{scenario.title} Role-Play (Speaking)</CardTitle>
                <CardDescription>{scenario.description || 'You are about to start a conversation role-play.'}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    You will have a short conversation with an AI. You will have <span className="font-bold">{timeLimit}</span> seconds for the entire interaction.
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

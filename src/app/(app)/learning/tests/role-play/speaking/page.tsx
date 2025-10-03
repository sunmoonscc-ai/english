
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { continueConversation } from "@/ai/flows/continue-conversation-flow";
import type { ConversationTurn } from "@/ai/flows/types";
import { Mic, StopCircle, Loader2, MessageSquare, Timer, User as UserIcon, Waves } from "lucide-react";
import { cn } from "@/lib/utils";

const RECORDING_DURATION = 10;

const TestView = () => {
    const { toast } = useToast();
    const router = useRouter();
    const { user } = useAuth();

    const [testState, setTestState] = useState<'idle' | 'recording' | 'processing'>('idle');
    const [conversation, setConversation] = useState<ConversationTurn[]>([]);
    const [countdown, setCountdown] = useState(RECORDING_DURATION);
    
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);
    const conversationEndRef = useRef<HTMLDivElement>(null);


     const scrollToBottom = () => {
        conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

     useEffect(() => {
        scrollToBottom();
    }, [conversation, testState]);
    
    useEffect(() => {
        if (testState === 'recording' && countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else if (testState === 'recording' && countdown === 0) {
            handleStopRecording();
        }
    }, [testState, countdown]);


    const cleanup = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            mediaRecorderRef.current.stop();
        }
    }, []);

    useEffect(() => {
        setConversation([{ speaker: 'AI', text: "Welcome to our cafe! What can I get for you today?" }]);
        return () => cleanup();
    }, [cleanup]);
    
    const handleStopRecording = useCallback(async () => {
        if (mediaRecorderRef.current?.state !== 'recording') return;
        
        mediaRecorderRef.current.stop();
        
        mediaRecorderRef.current.onstop = async () => {
            setTestState('processing');
            const recordedBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            audioChunksRef.current = [];

            if (recordedBlob.size === 0) {
                toast({ variant: "destructive", title: "No audio recorded", description: "Please speak into the microphone."});
                setTestState('idle');
                setCountdown(RECORDING_DURATION);
                return;
            }

            try {
                const reader = new FileReader();
                reader.readAsDataURL(recordedBlob);
                reader.onloadend = async () => {
                    const base64Audio = reader.result as string;
                    const { text } = await speechToText({ audioDataUri: base64Audio });
                    
                    if (!text || text.trim().length === 0) {
                        toast({ variant: "destructive", title: "Could not understand", description: "No speech was detected in the audio. Please try again." });
                        setTestState('idle');
                        setCountdown(RECORDING_DURATION);
                        return;
                    }

                    const newConversation: ConversationTurn[] = [...conversation, { speaker: 'User', text }];
                    setConversation(newConversation);
                    
                    const userLevel = user?.level || 'B1';
                    const aiResponse = await continueConversation({
                        title: "At the Cafe",
                        conversation: newConversation,
                        userLevel,
                    });
                    setConversation(prev => [...prev, { speaker: 'AI', text: aiResponse.nextQuestion }]);
                    setTestState('idle');
                    setCountdown(RECORDING_DURATION);
                };
            } catch (error) {
                console.error("Transcription or AI response failed:", error);
                toast({ variant: "destructive", title: "Error", description: "Could not process your audio. Please try again." });
                setTestState('idle');
                setCountdown(RECORDING_DURATION);
            }
        };

    }, [conversation, toast, user]);

    
    const startRecording = useCallback(async () => {
        if (testState !== 'idle') return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;
            setTestState('recording');
            setCountdown(RECORDING_DURATION);
            audioChunksRef.current = [];

            mediaRecorderRef.current = new MediaRecorder(stream);
            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };
            
            mediaRecorderRef.current.start();

        } catch (err) {
            console.error("Microphone permission denied:", err);
            toast({
                variant: "destructive",
                title: "Microphone permission needed",
                description: "Please allow microphone access in your browser settings to start recording.",
            });
            cleanup();
            setTestState('idle');
        }
    }, [testState, cleanup, toast]);

    return (
        <Card>
            <CardHeader>
                <CardTitle>Role-Play: At the Cafe</CardTitle>
                <CardDescription>
                    Press the microphone to start speaking. The recording will stop after 10 seconds.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-4 min-h-[150px] max-h-[300px] overflow-y-auto pr-4 bg-muted/30 p-4 rounded-lg">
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
                                <p className="font-semibold text-primary">{turn.speaker === 'AI' ? 'Barista' : user?.displayName || 'You'}</p>
                                <p className="text-muted-foreground whitespace-pre-wrap">{turn.text}</p>
                            </div>
                             {turn.speaker === 'User' && (
                                <div className="bg-secondary text-secondary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                                    <UserIcon className="h-5 w-5"/>
                                </div>
                             )}
                        </div>
                    ))}
                    {testState === 'processing' && (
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
                </div>
                
                <div className="space-y-4 text-center">
                    <div className="flex items-center justify-center gap-4">
                       <Button 
                            onClick={startRecording} 
                            disabled={testState !== 'idle'}
                            size="lg"
                            className="relative w-24 h-24 rounded-full"
                        >
                            {testState === 'recording' ? 
                                <StopCircle className="h-10 w-10 text-red-500" /> :
                                <Mic className="h-10 w-10" />
                            }
                            <span className="sr-only">{testState === 'recording' ? 'Stop Recording' : 'Start Recording'}</span>
                        </Button>
                    </div>
                     <div className="h-6 text-sm text-muted-foreground">
                        {testState === 'recording' && 
                            <div className="flex items-center justify-center gap-2">
                                <Waves className="h-4 w-4 text-red-500 animate-pulse" />
                                <span>Recording... {countdown}s</span>
                             </div>
                        }
                        {testState === 'processing' && 
                            <div className="flex items-center justify-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Processing...</span>
                             </div>
                        }
                    </div>
                </div>
            </CardContent>
            <CardFooter>
                <Button variant="ghost" onClick={() => router.push('/learning')}>Back to Learning Menu</Button>
            </CardFooter>
        </Card>
    );
}

const IntroView = ({ onStartTest }: { onStartTest: () => void }) => {
    return (
        <Card className="text-center">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle>Role-Play (Speaking): At the Cafe</CardTitle>
                <CardDescription>You are about to start a conversation role-play at a cafe.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    An AI barista will greet you. Press the microphone button to record your response for 10 seconds.
                </p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    Start
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => window.history.back()}>Back</Button>
            </CardFooter>
        </Card>
    );
};


export default function RolePlaySpeakingPage() {
    const [view, setView] = useState<'intro' | 'test'>('intro');
    const { toast } = useToast();

    const handleStartTest = async () => {
         try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
            setView('test');
        } catch (err) {
            console.error("Microphone permission denied:", err);
            toast({
                variant: "destructive",
                title: "Microphone permission needed",
                description: "Please allow microphone access in your browser settings for this test.",
            });
        }
    }

    return (
        <div className="container mx-auto p-4 md:p-8">
            <div className="w-full max-w-2xl mx-auto space-y-6">
                {view === 'intro' ? <IntroView onStartTest={handleStartTest} /> : <TestView />}
            </div>
        </div>
    );
}

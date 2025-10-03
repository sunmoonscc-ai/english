
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { Mic, Play, Loader2, Send, MessageSquare, Timer, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Timestamp, collection, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/hooks/use-auth";
import type { ConversationTurn } from '@/ai/flows/types';

const TIME_LIMIT_SECONDS = 30;

const TestView = () => {
    const { toast } = useToast();
    const router = useRouter();
    const { user } = useAuth();
    
    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [conversation, setConversation] = useState<ConversationTurn[]>([]);
    const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SECONDS);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const conversationEndRef = useRef<HTMLDivElement>(null);


    const handleStopAndTranscribe = async () => {
        if (!isRecording) return;
        
        setIsRecording(false);
        setIsTranscribing(true);

        mediaRecorderRef.current?.stop();
        // onstop will handle the rest

        mediaRecorderRef.current!.onstop = async () => {
            const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            if (audioBlob.size === 0) {
                toast({ variant: "destructive", title: "녹음 오류", description: "녹음된 내용이 없습니다." });
                setIsTranscribing(false);
                return;
            }

            try {
                const reader = new FileReader();
                reader.readAsDataURL(audioBlob);
                reader.onloadend = async () => {
                    const base64Audio = reader.result as string;
                    const { text } = await speechToText({ audioDataUri: base64Audio });
                    setConversation(prev => [...prev, { speaker: 'User', text: text }]);
                    audioChunksRef.current = [];
                };
            } catch (error) {
                console.error("Transcription failed:", error);
                toast({ variant: "destructive", title: "변환 오류", description: "오디오를 텍스트로 변환하는 데 실패했습니다." });
            } finally {
                setIsTranscribing(false);
            }
        };
    };

    const handleToggleRecording = async () => {
        if (isRecording) {
            handleStopAndTranscribe();
            return;
        }

        try {
            if (!streamRef.current) {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                streamRef.current = stream;
            }

            setIsRecording(true);
            audioChunksRef.current = [];
            
            mediaRecorderRef.current = new MediaRecorder(streamRef.current);
            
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
                title: "마이크 권한 필요",
                description: "녹음을 시작하려면 브라우저 설정에서 마이크 접근을 허용해주세요.",
            });
        }
    };
    
    const handleSubmitTest = useCallback(async () => {
        if (timerRef.current) clearInterval(timerRef.current);

        if (!user || conversation.length === 0) {
            router.push('/learning');
            return;
        }

        try {
            const historyCollectionRef = collection(db, "users", user.uid, "learningHistory");
            await addDoc(historyCollectionRef, {
                type: 'role-play-speaking',
                title: `STT Test`,
                date: Timestamp.now(),
                conversation: conversation,
                assessment: null, // No AI feedback for this simplified test
            });
            toast({ title: "Success!", description: "Your test has been submitted." });
        } catch (error) {
            console.error("Submission failed:", error);
            toast({ variant: "destructive", title: "Submission Failed", description: "An error occurred." });
        } finally {
            router.push('/learning');
        }

    }, [user, conversation, router, toast]);

    useEffect(() => {
        timerRef.current = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    if(timerRef.current) clearInterval(timerRef.current);
                    handleSubmitTest();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
                streamRef.current = null;
            }
        };
    }, [handleSubmitTest]);
    
    useEffect(() => {
        conversationEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [conversation]);

    const timeProgress = (timeLeft / TIME_LIMIT_SECONDS) * 100;
    const getDynamicTimeClass = () => {
        const percentageLeft = (timeLeft / TIME_LIMIT_SECONDS);
        if (percentageLeft < 0.34) return { text: "text-red-500", bg: "bg-red-500" };
        if (percentageLeft < 0.67) return { text: "text-orange-500", bg: "bg-orange-500" };
        return { text: "text-green-500", bg: "bg-green-500" };
    };
    const { text: timeTextColor, bg: timeBgColor } = getDynamicTimeClass();
    const isBlinking = (timeLeft / TIME_LIMIT_SECONDS) < 0.1 || timeLeft < 10;

    return (
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center mb-2">
                    <CardTitle>STT Test</CardTitle>
                    <div className={cn("flex items-center gap-2 font-bold text-lg", timeTextColor)}>
                        <Timer className={cn("h-5 w-5", { "animate-ping": isBlinking })}/>
                        <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                    </div>
                </div>
                 <Progress value={timeProgress} className="h-2" indicatorClassName={timeBgColor} />
                <CardDescription>
                    '마이크' 버튼을 눌러 녹음을 시작하고, '화살표' 버튼을 눌러 녹음을 마치고 텍스트로 변환하세요.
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
            <CardFooter className="flex-col items-stretch gap-4 pt-4">
                 <div className="flex w-full items-center justify-center space-x-4">
                    <Button 
                        size="icon" 
                        className={cn("w-16 h-16 rounded-full", isRecording && "bg-red-500 hover:bg-red-600")}
                        onClick={handleToggleRecording}
                        disabled={isTranscribing}
                    >
                        <Mic className="h-8 w-8" />
                    </Button>
                     <Button 
                        size="icon" 
                        className="w-16 h-16 rounded-full"
                        onClick={handleStopAndTranscribe}
                        disabled={!isRecording || isTranscribing}
                    >
                        {isTranscribing ? <Loader2 className="h-8 w-8 animate-spin" /> : <Send className="h-8 w-8" />}
                    </Button>
                </div>
                <Button variant="destructive" size="sm" onClick={handleSubmitTest} disabled={isTranscribing || isRecording}>
                    End Test
                </Button>
            </CardFooter>
        </Card>
    );
}

const IntroView = ({ onStartTest }: { onStartTest: () => void }) => {
    return (
        <Card className="text-center">
            <CardHeader>
                <Mic className="mx-auto h-12 w-12 text-primary" />
                <CardTitle>Role-Play (Speaking)</CardTitle>
                <CardDescription>
                    마이크 버튼을 사용하여 음성-텍스트 변환 기능을 테스트합니다.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <p>버튼을 눌러 마이크 테스트를 시작하세요.</p>
            </CardContent>
            <CardFooter className="justify-center">
                <Button onClick={onStartTest}>마이크 테스트 시작</Button>
            </CardFooter>
        </Card>
    );
};

export default function RolePlaySpeakingPage() {
    const { toast } = useToast();
    const [view, setView] = useState<'intro' | 'test'>('intro');

    const handleStartTest = async () => {
         try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
            setView('test');
        } catch (err) {
            console.error("Microphone permission denied:", err);
            toast({
                variant: "destructive",
                title: "마이크 권한 필요",
                description: "테스트를 진행하려면 브라우저 설정에서 마이크 접근을 허용해주세요.",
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

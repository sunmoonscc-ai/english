
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { continueConversation } from "@/ai/flows/continue-conversation-flow";
import type { ConversationTurn } from "@/ai/flows/types";
import { Mic, Play, Loader2, MessageSquare, Timer, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";


const RECORDING_DURATION = 10;

const TestView = () => {
    const { toast } = useToast();
    const router = useRouter();
    const { user } = useAuth();

    const [testState, setTestState] = useState<'idle' | 'recording' | 'recorded' | 'transcribing' | 'responded'>('idle');
    const [countdown, setCountdown] = useState(RECORDING_DURATION);
    const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
    const [transcribedText, setTranscribedText] = useState("");
    const [conversation, setConversation] = useState<ConversationTurn[]>([]);
    const [isWaitingForAI, setIsWaitingForAI] = useState(false);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    
    const cleanup = useCallback(() => {
        if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
        }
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
    
    const handleStartRecording = async () => {
        if (testState !== 'idle' && testState !== 'responded') return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            setTestState('recording');
            setRecordedBlob(null);
            setTranscribedText("");
            audioChunksRef.current = [];

            mediaRecorderRef.current = new MediaRecorder(stream);
            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };
            
            mediaRecorderRef.current.onstop = () => {
                const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                setRecordedBlob(blob);
                cleanup();
                setTestState('recorded');
                setCountdown(RECORDING_DURATION);
            };

            mediaRecorderRef.current.start();
            setCountdown(RECORDING_DURATION - 1);
            
            countdownIntervalRef.current = setInterval(() => {
                setCountdown(prev => {
                    if (prev <= 1) {
                        if (mediaRecorderRef.current?.state === 'recording') {
                            mediaRecorderRef.current.stop();
                        }
                        clearInterval(countdownIntervalRef.current!);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);

        } catch (err) {
            console.error("Microphone permission denied:", err);
            toast({
                variant: "destructive",
                title: "마이크 권한 필요",
                description: "녹음을 시작하려면 브라우저 설정에서 마이크 접근을 허용해주세요.",
            });
            cleanup();
            setTestState('idle');
        }
    };
    
    const handlePlayRecording = () => {
        if (recordedBlob) {
            const audioUrl = URL.createObjectURL(recordedBlob);
            const audio = new Audio(audioUrl);
            audio.play();
        }
    };
    
    const handleConvertToText = async () => {
        if (!recordedBlob) {
            toast({ variant: "destructive", title: "녹음 파일 없음", description: "먼저 목소리를 녹음해주세요." });
            return;
        }
        setTestState('transcribing');
        try {
            const reader = new FileReader();
            reader.readAsDataURL(recordedBlob);
            reader.onloadend = async () => {
                const base64Audio = reader.result as string;
                const { text } = await speechToText({ audioDataUri: base64Audio });
                setTranscribedText(text);

                const newConversation: ConversationTurn[] = [...conversation, { speaker: 'User', text }];
                setConversation(newConversation);
                setTestState('recorded'); 
                
                // Get AI response
                setIsWaitingForAI(true);
                const userLevel = user?.level || 'B1';
                const aiResponse = await continueConversation({
                    title: "At the Cafe",
                    conversation: newConversation,
                    userLevel,
                });
                setConversation(prev => [...prev, { speaker: 'AI', text: aiResponse.nextQuestion }]);
                setIsWaitingForAI(false);
                setTestState('responded');
            };
        } catch (error) {
            console.error("Transcription or AI response failed:", error);
            toast({ variant: "destructive", title: "변환 또는 응답 오류", description: "오디오를 처리하거나 AI 응답을 가져올 수 없습니다." });
            setTestState('recorded');
            setIsWaitingForAI(false);
        }
    };
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Role-Play: At the Cafe</CardTitle>
                <CardDescription>
                    AI 바리스타의 질문에 답하세요. '녹음' 버튼을 눌러 10초간 말하고, 결과를 확인하세요.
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
                    {isWaitingForAI && (
                         <div className="flex gap-3">
                            <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                                <MessageSquare className="h-5 w-5"/>
                            </div>
                            <div className="bg-muted p-3 rounded-lg rounded-tl-none">
                               <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                            </div>
                        </div>
                    )}
                </div>
                
                <div className="space-y-4 text-center">
                    <div className="flex items-center justify-center gap-4">
                        <div className="flex flex-col items-center gap-2">
                             <Button 
                                onClick={handleStartRecording} 
                                disabled={testState === 'recording' || testState === 'transcribing'}
                                size="lg"
                                className="relative w-24 h-24 rounded-full"
                            >
                                <Mic className="h-10 w-10" />
                                <span className="sr-only">녹음</span>
                            </Button>
                            <div className="h-6 text-lg font-bold">
                                {testState === 'recording' && <span>{countdown}</span>}
                            </div>
                        </div>

                        {recordedBlob && (
                            <Button onClick={handlePlayRecording} disabled={testState === 'recording' || testState === 'transcribing'} variant="outline" size="icon" className="w-16 h-16 rounded-full">
                                <Play className="h-8 w-8" />
                                <span className="sr-only">재생</span>
                            </Button>
                        )}
                    </div>
                     <div className="space-y-2">
                        <Button 
                            onClick={handleConvertToText} 
                            disabled={!recordedBlob || testState === 'transcribing' || testState === 'recording'} 
                            className="w-full"
                        >
                            {testState === 'transcribing' ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    변환 중...
                                </>
                            ) : (
                                "텍스트로 변환"
                            )}
                        </Button>
                        <Textarea 
                            value={transcribedText}
                            readOnly
                            placeholder="변환된 텍스트가 여기에 표시됩니다..."
                            className="min-h-[100px] bg-muted/50"
                        />
                    </div>
                </div>
            </CardContent>
            <CardFooter>
                <Button variant="ghost" onClick={() => router.push('/learning')}>학습 메뉴로 돌아가기</Button>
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
                    An AI barista will greet you. You will have <span className="font-bold">{RECORDING_DURATION}</span> seconds to record your response.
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

    
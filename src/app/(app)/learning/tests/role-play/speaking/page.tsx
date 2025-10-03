
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { Mic, Play, Loader2, Send, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

const RECORDING_DURATION = 30;

const TestView = () => {
    const { toast } = useToast();
    const router = useRouter();

    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [timeLeft, setTimeLeft] = useState(RECORDING_DURATION);
    const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
    const [transcribedText, setTranscribedText] = useState("");

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    
    const cleanup = useCallback(() => {
        if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
            timerIntervalRef.current = null;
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
        return () => cleanup();
    }, [cleanup]);

    useEffect(() => {
        if (!isRecording) return;
        
        if (timeLeft <= 0) {
            if (mediaRecorderRef.current?.state === 'recording') {
                mediaRecorderRef.current.stop();
            }
            if (timerIntervalRef.current) {
                clearInterval(timerIntervalRef.current);
            }
            setIsRecording(false);
            return;
        }
        
        timerIntervalRef.current = setInterval(() => {
            setTimeLeft(prev => prev - 1);
        }, 1000);

        return () => {
            if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        }
    }, [isRecording, timeLeft]);
    
    const handleStartRecording = async () => {
        if (isRecording || isTranscribing) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            setIsRecording(true);
            setRecordedBlob(null);
            setTranscribedText("");
            setTimeLeft(RECORDING_DURATION);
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
                setIsRecording(false);
            };

            mediaRecorderRef.current.start();
        } catch (err) {
            console.error("Microphone permission denied:", err);
            toast({
                variant: "destructive",
                title: "마이크 권한 필요",
                description: "녹음을 시작하려면 브라우저 설정에서 마이크 접근을 허용해주세요.",
            });
            cleanup();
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
        setIsTranscribing(true);
        try {
            const reader = new FileReader();
            reader.readAsDataURL(recordedBlob);
            reader.onloadend = async () => {
                const base64Audio = reader.result as string;
                const { text } = await speechToText({ audioDataUri: base64Audio });
                setTranscribedText(text);
                setIsTranscribing(false);
            };
        } catch (error) {
            console.error("Transcription failed:", error);
            toast({ variant: "destructive", title: "변환 오류", description: "오디오를 처리할 수 없습니다." });
            setIsTranscribing(false);
        }
    };

    const timeProgress = (timeLeft / RECORDING_DURATION) * 100;
  
    const getDynamicTimeClass = () => {
        const percentageLeft = (timeLeft / RECORDING_DURATION);
        if (percentageLeft < 0.34) return "text-red-500";
        if (percentageLeft < 0.67) return "text-orange-500";
        return "text-green-500";
    };

    const timeTextColor = getDynamicTimeClass();
    const isBlinking = (timeLeft / RECORDING_DURATION) < 0.1 || timeLeft < 10;
    
    return (
        <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle>Speech-to-Text(STT) 테스트</CardTitle>
                     <div className={cn("flex items-center gap-2 font-bold text-lg", timeTextColor)}>
                        <Timer className={cn("h-5 w-5", { "animate-ping": isBlinking })}/>
                        <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                    </div>
                </div>
                 <Progress value={timeProgress} className="h-2" indicatorClassName={cn(timeLeft <= RECORDING_DURATION * 0.34 ? "bg-red-500" : timeLeft <= RECORDING_DURATION * 0.67 ? "bg-orange-500" : "bg-green-500")} />
                <CardDescription>
                    '녹음' 버튼을 눌러 {RECORDING_DURATION}초간 말하고, '재생'으로 확인한 뒤, '텍스트로 변환'을 눌러 결과를 확인하세요.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center justify-center gap-4">
                    <div className="flex flex-col items-center gap-2">
                        <Button 
                            onClick={handleStartRecording} 
                            disabled={isRecording || isTranscribing} 
                            size="lg"
                            className="relative w-24 h-24 rounded-full"
                        >
                            <Mic className="h-10 w-10" />
                            <span className="sr-only">녹음</span>
                        </Button>
                    </div>

                    {recordedBlob && (
                        <Button onClick={handlePlayRecording} disabled={isRecording || isTranscribing} variant="outline" size="icon" className="w-16 h-16 rounded-full">
                            <Play className="h-8 w-8" />
                            <span className="sr-only">재생</span>
                        </Button>
                    )}
                </div>

                <div className="space-y-2">
                    <Button 
                        onClick={handleConvertToText} 
                        disabled={!recordedBlob || isTranscribing || isRecording} 
                        className="w-full"
                    >
                        {isTranscribing ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                변환 중...
                            </>
                        ) : (
                            <>
                                <Send className="mr-2 h-4 w-4" />
                                텍스트로 변환
                            </>
                        )}
                    </Button>
                    <Textarea 
                        value={transcribedText}
                        readOnly
                        placeholder="변환된 텍스트가 여기에 표시됩니다..."
                        className="min-h-[100px] bg-muted/50"
                    />
                </div>
            </CardContent>
            <CardFooter>
                <Button variant="ghost" onClick={() => router.push('/learning')}>학습 메뉴로 돌아가기</Button>
            </CardFooter>
        </Card>
    );
}

const IntroView = ({ onStart }: { onStart: () => void }) => {
    return (
        <Card>
            <CardHeader className="text-center">
                <Mic className="mx-auto h-12 w-12 text-primary" />
                <CardTitle>말하기(Speaking) 테스트</CardTitle>
                <CardDescription>마이크를 사용하여 음성-텍스트 변환 기능을 테스트합니다.</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
                <p>버튼을 눌러 마이크 테스트를 시작하세요.</p>
            </CardContent>
            <CardFooter className="justify-center">
                <Button onClick={onStart}>마이크 테스트 시작</Button>
            </CardFooter>
        </Card>
    );
};


export default function STTTestPage() {
    const { user, loading } = useAuth();
    const [view, setView] = useState<'intro' | 'test'>('intro');
    const { toast } = useToast();

    const handleStart = async () => {
         try {
            // Check for permission beforehand
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            // Stop the tracks immediately after getting permission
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

    if (loading || !user) {
        return <div className="container mx-auto p-4 md:p-8 flex items-center justify-center"><Loader2 className="mx-auto h-12 w-12 animate-spin" /></div>;
    }

    return (
        <div className="container mx-auto p-4 md:p-8">
            <div className="w-full max-w-2xl mx-auto space-y-6">
                {view === 'intro' ? <IntroView onStart={handleStart} /> : <TestView />}
            </div>
        </div>
    );
}

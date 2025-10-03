
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { Mic, Play, Loader2, Send } from "lucide-react";

const RECORDING_DURATION = 5;

const TestView = () => {
    const { toast } = useToast();
    const router = useRouter();

    const [isRecording, setIsRecording] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [countdown, setCountdown] = useState(RECORDING_DURATION);
    const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
    const [transcribedText, setTranscribedText] = useState("");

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
        return () => cleanup();
    }, [cleanup]);
    
    const handleStartRecording = async () => {
        if (isRecording || isTranscribing) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            setIsRecording(true);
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
                setIsRecording(false);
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
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Speech-to-Text(STT) 테스트</CardTitle>
                <CardDescription>
                    '녹음' 버튼을 눌러 5초간 말하고, '재생'으로 확인한 뒤, '텍스트로 변환'을 눌러 결과를 확인하세요.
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
                        <div className="h-6 text-lg font-bold">
                            {isRecording && <span>{countdown}</span>}
                        </div>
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
                <CardTitle>말하기(Speaking) 테스트 2</CardTitle>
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


export default function STTTestPage2() {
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


"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { speechToText } from "@/ai/flows/speech-to-text-flow";
import { Mic, Play, Loader2, Send, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

const RECORDING_DURATION = 10;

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
        setIsRecording(false);
    }, []);

    const startAutoRecording = useCallback(async () => {
        if (isRecording) return;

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
                setIsRecording(false);
                setCountdown(RECORDING_DURATION);
                if (streamRef.current) {
                    streamRef.current.getTracks().forEach(track => track.stop());
                    streamRef.current = null;
                }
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
    }, [isRecording, cleanup, toast]);

    useEffect(() => {
        startAutoRecording();
        return () => cleanup();
    }, [startAutoRecording, cleanup]);

    const handlePlayRecording = () => {
        if (recordedBlob) {
            const audioUrl = URL.createObjectURL(recordedBlob);
            const audio = new Audio(audioUrl);
            audio.play();
        }
    };

    const handleConvertToText = async () => {
        if (!recordedBlob) {
            toast({ variant: "destructive", title: "녹음 파일 없음", description: "녹음이 완료될 때까지 기다려주세요." });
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
                <CardTitle>Role-Play: At the Cafe</CardTitle>
                <CardDescription>
                    The barista has spoken. Respond to the question. Recording has started automatically.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="flex gap-3">
                    <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                        <MessageSquare className="h-5 w-5"/>
                    </div>
                    <div className="bg-muted p-3 rounded-lg rounded-tl-none max-w-[80%]">
                        <p className="font-semibold text-primary">Barista</p>
                        <p className="text-muted-foreground whitespace-pre-wrap">Welcome to our cafe! What can I get for you today?</p>
                    </div>
                </div>

                <div className="flex items-center justify-center gap-4">
                     <div className="flex flex-col items-center gap-2">
                        <div className={cn(
                            "flex items-center justify-center w-24 h-24 rounded-full",
                            isRecording ? "bg-red-500/20 text-red-500" : "bg-muted"
                        )}>
                            <Mic className="h-10 w-10" />
                        </div>
                        <div className="h-6 text-lg font-bold text-center">
                            {isRecording ? (
                                <span className="text-red-500 animate-pulse">{countdown}</span>
                            ) : (
                                <span>{recordedBlob ? "Recording finished" : " "}</span>
                            )}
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
                <CardTitle>Role-Play (Speaking): At the Cafe</CardTitle>
                <CardDescription>Practice ordering at a cafe. You will have 10 seconds to respond.</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
                <p>Press the button below to start the test.</p>
            </CardContent>
            <CardFooter className="justify-center">
                <Button onClick={onStart}>Start Test</Button>
            </CardFooter>
        </Card>
    );
};

export default function RolePlaySpeakingPage() {
    const { toast } = useToast();
    const [view, setView] = useState<'intro' | 'test'>('intro');

    const handleStart = async () => {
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
                {view === 'intro' ? <IntroView onStart={handleStart} /> : <TestView />}
            </div>
        </div>
    );
}

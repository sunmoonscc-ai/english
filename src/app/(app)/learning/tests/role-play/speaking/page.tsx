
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
import { cn } from "@/lib/utils";

const RECORDING_DURATION = 5;

export default function STT_Test_Page() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [countdown, setCountdown] = useState(RECORDING_DURATION);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [transcribedText, setTranscribedText] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const cleanupRecording = useCallback(() => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
    setIsRecording(false);
    setCountdown(RECORDING_DURATION);
  }, []);

  const handleStartRecording = async () => {
    if (isRecording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
        cleanupRecording();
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
        title: "Microphone Required",
        description: "Please allow microphone access in your browser settings to start recording.",
      });
      cleanupRecording();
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
      toast({ variant: "destructive", title: "No Recording", description: "Please record your voice first." });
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
      toast({ variant: "destructive", title: "Transcription Error", description: "Could not process audio." });
      setIsTranscribing(false);
    }
  };
  
  useEffect(() => {
      return () => cleanupRecording();
  }, [cleanupRecording]);

  if (loading || !user) {
    return <div className="container mx-auto p-4 md:p-8 flex items-center justify-center"><Loader2 className="mx-auto h-12 w-12 animate-spin" /></div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Speech-to-Text Test</CardTitle>
            <CardDescription>
              Record your voice for 5 seconds, play it back, and convert it to text.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-center gap-4">
              <div className="flex flex-col items-center gap-2">
                <Button 
                    onClick={handleStartRecording} 
                    disabled={isRecording} 
                    size="lg"
                    className="relative w-24 h-24 rounded-full"
                >
                  <Mic className="h-10 w-10" />
                  <span className="sr-only">Record</span>
                </Button>
                <div className="h-6 text-lg font-bold">
                    {isRecording && <span>{countdown}</span>}
                </div>
              </div>

              {recordedBlob && (
                <Button onClick={handlePlayRecording} variant="outline" size="icon" className="w-16 h-16 rounded-full">
                  <Play className="h-8 w-8" />
                  <span className="sr-only">Play</span>
                </Button>
              )}
            </div>

            <div className="space-y-2">
                <Button 
                    onClick={handleConvertToText} 
                    disabled={!recordedBlob || isTranscribing} 
                    className="w-full"
                >
                  {isTranscribing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Converting...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Convert to Text
                    </>
                  )}
                </Button>
                <Textarea 
                    value={transcribedText}
                    readOnly
                    placeholder="Converted text will appear here..."
                    className="min-h-[100px] bg-muted/50"
                />
            </div>
          </CardContent>
           <CardFooter>
                <Button variant="ghost" onClick={() => router.push('/learning')}>Back to Learning</Button>
            </CardFooter>
        </Card>
      </div>
    </div>
  );
}


"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Speaker, Mic, Play, Info, CheckCircle, XCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const SpeakerTest = () => {
  const [testState, setTestState] = useState<"idle" | "playing" | "finished">("idle");
  const [showAlert, setShowAlert] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  const playScale = async () => {
    setTestState("playing");
    setShowAlert(false);

    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const context = audioContextRef.current;
    
    // Resume context if it's suspended (required by browser policies)
    if (context.state === 'suspended') {
      await context.resume();
    }

    const notes = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25]; // C4 to C5
    const duration = 0.3;

    notes.forEach((freq, i) => {
      const oscillator = context.createOscillator();
      const gainNode = context.createGain();
      
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(freq, context.currentTime + i * duration);
      gainNode.gain.setValueAtTime(0.5, context.currentTime + i * duration);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + (i + 1) * duration - 0.05);
      
      oscillator.connect(gainNode);
      gainNode.connect(context.destination);
      
      oscillator.start(context.currentTime + i * duration);
      oscillator.stop(context.currentTime + (i + 1) * duration);
    });

    setTimeout(() => {
      setTestState("finished");
    }, notes.length * duration * 1000);
  };

  const handleNo = () => {
    setShowAlert(true);
    setTestState("idle");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Speaker /> Speaker Test
        </CardTitle>
        <CardDescription>
          Test if your speakers or headphones are working correctly.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {showAlert && (
          <Alert variant="destructive">
            <Info className="h-4 w-4" />
            <AlertTitle>Speaker Issue Detected</AlertTitle>
            <AlertDescription>
              Please check your speaker/headphone connection, ensure they are
              not muted, and that the volume is turned up.
            </AlertDescription>
          </Alert>
        )}
        {testState === "idle" && (
          <Button onClick={playScale}>
            <Play className="mr-2" />
            Test Speaker
          </Button>
        )}
        {testState === "playing" && (
          <p className="text-muted-foreground">Playing sound...</p>
        )}
        {testState === "finished" && (
          <div className="space-y-3">
            <p className="font-semibold">Did you hear the sound?</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setTestState("idle")}>
                <CheckCircle className="mr-2" /> Yes
              </Button>
              <Button size="sm" variant="destructive" onClick={handleNo}>
                <XCircle className="mr-2" /> No
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const MicrophoneTest = () => {
  const [testState, setTestState] = useState<"idle" | "recording" | "playing" | "finished">("idle");
  const [showAlert, setShowAlert] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [volume, setVolume] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setShowAlert(false);
      setTestState("recording");
      setRecordedBlob(null);

      audioChunksRef.current = [];
      mediaRecorderRef.current = new MediaRecorder(stream);

      // Volume analysis setup
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);
      
      const drawVolume = () => {
        if (analyserRef.current) {
          const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = dataArray.reduce((a, b) => a + b, 0);
          let avg = sum / dataArray.length;
          setVolume(avg);
        }
        animationFrameRef.current = requestAnimationFrame(drawVolume);
      };
      drawVolume();

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setRecordedBlob(blob);
        setTestState("playing");
      };

      mediaRecorderRef.current.start();

      setTimeout(() => {
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      }, 5000);

    } catch (err) {
      console.error("Mic access denied:", err);
      setShowAlert(true);
      setTestState("idle");
    }
  };
  
  const playRecording = () => {
      if (recordedBlob) {
          const audioUrl = URL.createObjectURL(recordedBlob);
          const audio = new Audio(audioUrl);
          audio.play();
          audio.onended = () => setTestState("finished");
      }
  };

  const handleNo = () => {
    setShowAlert(true);
    setTestState("idle");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mic /> Microphone Test
        </CardTitle>
        <CardDescription>
          Record a short 5-second clip to test your microphone.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {showAlert && (
          <Alert variant="destructive">
            <Info className="h-4 w-4" />
            <AlertTitle>Microphone Issue Detected</AlertTitle>
            <AlertDescription>
              Please check your microphone connection and ensure you have granted microphone access permissions in your browser settings.
            </AlertDescription>
          </Alert>
        )}
        
        {testState === "idle" && (
            <Button onClick={startRecording}>
                <Mic className="mr-2" />
                Start Recording
            </Button>
        )}

        {testState === "recording" && (
            <div className="space-y-2">
                <p className="text-muted-foreground">Recording for 5 seconds...</p>
                <Progress value={volume} className="w-full" />
                <p className="text-xs text-muted-foreground">Input Volume</p>
            </div>
        )}
        
        {testState === "playing" && (
            <div className="space-y-3">
                <p className="font-semibold">Recording finished. Click below to listen.</p>
                <Button onClick={playRecording}>
                    <Play className="mr-2" />
                    Play Recording
                </Button>
            </div>
        )}

        {testState === "finished" && (
          <div className="space-y-3">
            <p className="font-semibold">Did you hear your recording correctly?</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setTestState("idle")}>
                <CheckCircle className="mr-2" /> Yes
              </Button>
              <Button size="sm" variant="destructive" onClick={handleNo}>
                <XCircle className="mr-2" /> No
              </Button>
            </div>
          </div>
        )}

      </CardContent>
    </Card>
  );
};


export default function SpeakerMicPage() {
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Speaker/Mic Check</h1>
        <p className="text-muted-foreground">
          Use these tools to ensure your audio devices are working correctly
          before you start a learning session.
        </p>
      </div>

      <div className="space-y-8">
        <SpeakerTest />
        <MicrophoneTest />
      </div>
    </div>
  );
}

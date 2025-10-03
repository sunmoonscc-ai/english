
"use client";

import { useState, useRef, useCallback, useEffect } from 'react';

// This hook is currently not used as the logic has been moved directly into the component
// for better state management and stability. It is kept here for reference or future use.

interface AudioRecorderOptions {
  silenceTimeout?: number;
  onSilence?: () => void;
}

export const useAudioRecorder = (options: AudioRecorderOptions = {}) => {
  const { silenceTimeout = 2000, onSilence } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const stopRecordingInternal = useCallback((invokeSilenceCallback: boolean) => {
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
    
    if (invokeSilenceCallback && onSilence) {
      onSilence();
    }
  }, [onSilence]);


  const processAudio = useCallback(() => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteTimeDomainData(dataArray);
    
    let sum = 0;
    for (const value of dataArray) {
      sum += Math.pow(value / 128.0 - 1, 2);
    }
    const rms = Math.sqrt(sum / dataArray.length);

    if (rms > 0.01) { // Speaking detected
      if (!isSpeaking) setIsSpeaking(true);
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
    } else { // Silence detected
      if (isSpeaking) {
        if (!silenceTimerRef.current) {
          silenceTimerRef.current = setTimeout(() => {
            stopRecordingInternal(true);
          }, silenceTimeout);
        }
      }
    }

    if (isRecording) {
      animationFrameRef.current = requestAnimationFrame(processAudio);
    }
  }, [isRecording, isSpeaking, silenceTimeout, stopRecordingInternal]);

  const startRecording = useCallback((stream: MediaStream) => {
    if (isRecording) return;
    streamRef.current = stream;
    
    try {
      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      streamSourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      streamSourceRef.current.connect(analyserRef.current);

      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        // The onSilence callback handles the logic now
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current)
      }
      animationFrameRef.current = requestAnimationFrame(processAudio);

    } catch (error) {
      console.error("Error starting recording:", error);
      setIsRecording(false);
    }
  }, [isRecording, processAudio]);
  
  const stopRecording = useCallback(() => {
    if (isRecording) {
      stopRecordingInternal(false);
    }
    if (audioChunksRef.current.length > 0) {
      const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      audioChunksRef.current = [];
      return blob;
    }
    return null;
  }, [isRecording, stopRecordingInternal]);


  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (mediaRecorderRef.current?.state === "recording") mediaRecorderRef.current.stop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
       if (streamSourceRef.current) {
        streamSourceRef.current.disconnect();
        streamSourceRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
    };
  }, []);

  return { isRecording, isSpeaking, startRecording, stopRecording };
};

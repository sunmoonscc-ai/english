
"use client";

import { useState, useRef, useCallback, useEffect } from 'react';

interface AudioRecorderOptions {
  silenceTimeout?: number; // in milliseconds
  minDecibels?: number;
}

export const useAudioRecorder = (options: AudioRecorderOptions = {}) => {
  const { silenceTimeout = 2000, minDecibels = -45 } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopRecordingInternal = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    
    setIsRecording(false);
    setIsSpeaking(false);
  }, []);

  const detectSilence = useCallback(() => {
    if (!analyserRef.current || !isRecording) {
      if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
      }
      return;
    }

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteTimeDomainData(dataArray);
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
        sum += (dataArray[i] - 128) * (dataArray[i] - 128);
    }
    const rms = Math.sqrt(sum / dataArray.length);

    if (rms > 1) { 
      if (!isSpeaking) setIsSpeaking(true);
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
    } else if (isSpeaking) {
      if (!silenceTimerRef.current) {
        silenceTimerRef.current = setTimeout(() => {
          setIsSpeaking(false);
          stopRecordingInternal();
        }, silenceTimeout);
      }
    }
    animationFrameRef.current = requestAnimationFrame(detectSilence);
  }, [isSpeaking, silenceTimeout, stopRecordingInternal, isRecording]);

  const startRecording = useCallback(async (stream: MediaStream) => {
    if (isRecording) return;
    
    try {
      streamRef.current = stream;
       if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      mediaRecorderRef.current = new MediaRecorder(stream);
      const source = audioContextRef.current.createMediaStreamSource(stream);
      streamSourceRef.current = source;
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 2048;
      source.connect(analyserRef.current);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        if (audioChunksRef.current.length > 0) {
            const audioBlobResult = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            setAudioBlob(audioBlobResult);
        }
        audioChunksRef.current = [];
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setIsSpeaking(false); 
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = requestAnimationFrame(detectSilence);
    } catch (error) {
      console.error("Error starting recording:", error);
    }
  }, [isRecording, detectSilence]);

  const stopRecording = useCallback(() => {
    if (!isRecording) return;
    stopRecordingInternal();
  }, [isRecording, stopRecordingInternal]);

  const resetAudio = useCallback(() => {
    setAudioBlob(null);
  }, []);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      stopRecordingInternal();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
       if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
         try {
            audioContextRef.current.close();
         } catch(e) {
            console.error("Error closing audio context", e);
         }
      }
    };
  }, [stopRecordingInternal]);

  return {
    isRecording,
    isSpeaking,
    startRecording,
    stopRecording,
    audioBlob,
    resetAudio,
  };
};

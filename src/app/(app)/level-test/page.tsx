
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from "@/hooks/use-auth";
import { User } from "@/components/auth-provider";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, setDoc, query, where, orderBy, getDoc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2, XCircle, BookOpen, User as UserIcon, BrainCircuit, ArrowLeft, RotateCcw } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Translatable } from '@/components/translatable';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// ... (불필요한 import/부분 생략)

function getCorrectOptionId(q: Question): string {
  for (const opt of q.options) {
      if (q.answer.trim() === opt.id.trim()) return opt.id;
      if (q.answer.trim() === opt.text.trim()) return opt.id;
  }
  return q.answer.trim();
}

// ... TestTaker 컴포넌트 내부
const handleSubmit = useCallback(async () => {
  if (isSubmitting) return;
  setIsSubmitting(true);
  if (timerRef.current) clearInterval(timerRef.current);

  try {
      let score = 0;
      questions.forEach(q => {
          const userAnswer = answers[q.id];
          if (q.type === "multiple-choice") {
              // 객관식은 always id로 비교
              const correctId = getCorrectOptionId(q);
              if (userAnswer && userAnswer.trim() === correctId) {
                  score++;
              }
          } else {
              // 주관식은 text 비교(기존 방식대로)
              if (userAnswer && userAnswer.trim() === q.answer.trim()) {
                  score++;
              }
          }
      });

      const level = getLevelFromScore(score, questions.length);

      if (user) {
          const userDocRef = doc(db, "users", user.uid);
          await setDoc(userDocRef, { 
            level,
            levelTest: {
              answers,
              date: new Date(),
              score,
            }
          }, { merge: true });
      }
      
      onTestComplete({answers, score, level});
      await reloadUser();

  } catch (error) {
      console.error("Level test submission failed:", error);
      toast({
          variant: "destructive",
          title: "An error occurred",
          description: "Failed to submit your test. Please try again.",
      });
      setIsSubmitting(false);
  }
}, [answers, onTestComplete, toast, user, reloadUser, isSubmitting, questions]);

// ... (중간 생략, TestResultViewer 부분에서도 동일하게 정답 인식 함수 활용)
const TestResultViewer = ({ userForResults, answers, score, level, questions, onBack, onRetake }: TestResultViewerProps) => {
// ...
return (
  <>
    {/* ... */}
    <CardContent className="space-y-8">
      {questions.map((q) => {
        const userAnswer = answers[q.id];
        let isCorrect = false;
        if (q.type === "multiple-choice") {
          const correctId = getCorrectOptionId(q);
          isCorrect = userAnswer && userAnswer.trim() === correctId;
        } else {
          isCorrect = userAnswer && userAnswer.trim() === q.answer.trim();
        }
        // ... 나머지는 그대로
        return (
          <div key={q.id}>
            {/* ...중략... */}
            {q.type === 'multiple-choice' ? (
                <div className="space-y-2">
                {q.options.map(opt => {
                    const correctId = getCorrectOptionId(q);
                    const isUserChoice = userAnswer === opt.id;
                    const isAnswer = correctId === opt.id;
                    let stateClass = "";
                    if (isUserChoice && !isCorrect) stateClass = "text-red-600";
                    if (isAnswer) stateClass = "text-green-600";
                    return (
                        <div key={opt.id} className={`flex items-center space-x-2 ${stateClass}`}>
                        {isAnswer ? <CheckCircle2 className="h-4 w-4" /> : isUserChoice ? <XCircle className="h-4 w-4" /> : <div className="w-4 h-4" />}
                        <span className={`${isAnswer || isUserChoice ? 'font-bold' : ''}`}>({opt.id}) {opt.text}</span>
                        </div>
                    )
                })}
                </div>
            ) : (
                // ...이하 생략(주관식은 기존과 동일)
                <div className="space-y-2 text-sm">
                    <div className={`flex items-center gap-2 ${isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                        {isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                        <div><span className="font-bold">Your Answer:</span> {userAnswer || <span className="italic">No answer</span>}</div>
                    </div>
                    {!isCorrect && (
                        <div className="flex items-center gap-2 text-green-600">
                            <CheckCircle2 className="h-4 w-4" />
                            <div><span className="font-bold">Correct Answer:</span> {q.answer}</div>
                        </div>
                    )}
                </div>
            )}
            {/* ...중략... */}
          </div>
        );
      })}
    </CardContent>
    {/* ... */}
  </>
);
};
// ... 나머지는 기존과 동일


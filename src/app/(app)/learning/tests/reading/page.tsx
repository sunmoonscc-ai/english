
"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import { doc, setDoc, Timestamp, addDoc, collection } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Coffee, Timer, Send, Bot } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { cn } from '@/lib/utils';
import { continueConversation } from '@/ai/flows/role-play-flow';
import type { ConversationMessage } from '@/ai/flows/types';
import { generateConversationReport } from '@/ai/flows/conversation-report-flow';

const TIME_LIMIT_SECONDS = 60 * 1; // 1 minute
const SCENARIO_ID = "cafe";
const SCENARIO_PROMPT = "You are a friendly barista in a cozy coffee shop. Your goal is to take the customer's order, maybe suggest a pastry, and have a brief, pleasant chat. Start by greeting the customer.";

const TestIntroduction = ({ onStartTest, timeLimit, router }: { onStartTest: () => void, timeLimit: number, router: any }) => {
    return (
        <Card className="text-center">
            <CardHeader>
                <Coffee className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">Cafe Role-Play</CardTitle>
                <CardDescription>You are about to start the Cafe role-play scenario.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <p className="text-lg">
                    You will have <span className="font-bold">{Math.floor(timeLimit / 60)}</span> minute(s) to complete the conversation.
                </p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    Start
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => router.push('/learning/tests')}>Back to Role-Play</Button>
            </CardFooter>
        </Card>
    );
};

const ConversationPlayer = ({ timeLimit, onConversationEnd }: {
  timeLimit: number;
  onConversationEnd: (history: ConversationMessage[]) => Promise<void>;
}) => {
  const [history, setHistory] = useState<ConversationMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isAiResponding, setIsAiResponding] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimit);
  const { toast } = useToast();
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const conversationEndRef = useRef(onConversationEnd);

  useEffect(() => {
    conversationEndRef.current = onConversationEnd;
  }, [onConversationEnd]);

  const handleEndConversation = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    toast({ title: "Time's Up!", description: "Generating your performance report..." });
    setIsAiResponding(true);

    // Ensure history is up-to-date before sending
    setHistory(currentHistory => {
        conversationEndRef.current(currentHistory);
        return currentHistory;
    });

  }, [toast]);
  
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setTimeLeft(prevTime => {
        if (prevTime <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleEndConversation();
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [handleEndConversation]);

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;

    const newUserMessage: ConversationMessage = { role: 'user', content: userInput.trim() };
    const newHistory = [...history, newUserMessage];
    setHistory(newHistory);
    setUserInput('');
    setIsAiResponding(true);

    try {
        const { response } = await continueConversation({
            scenarioPrompt: SCENARIO_PROMPT,
            history: newHistory,
        });

        const newAiMessage: ConversationMessage = { role: 'model', content: response };
        setHistory(prev => [...prev, newAiMessage]);

    } catch (error) {
        console.error("Error getting AI response:", error);
        toast({
            variant: "destructive",
            title: "Error",
            description: "Could not get a response from the AI. Please try again."
        });
    } finally {
        setIsAiResponding(false);
    }
  };

  const handleStart = async () => {
    setIsAiResponding(true);
    try {
        const { response } = await continueConversation({
            scenarioPrompt: SCENARIO_PROMPT,
            history: [],
        });
        const welcomeMessage: ConversationMessage = { role: 'model', content: response };
        setHistory([welcomeMessage]);
    } catch (error) {
        console.error("Error starting conversation:", error);
        toast({
            variant: "destructive",
            title: "Error",
            description: "Could not start the conversation. Please try again."
        });
    } finally {
        setIsAiResponding(false);
    }
  }

  useEffect(() => {
    handleStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const timeProgress = (timeLeft / timeLimit) * 100;
  
  const getTimeStyles = () => {
    if (timeLeft <= timeLimit * 0.1) return { textColor: "text-red-500", indicatorColor: "bg-red-500" };
    if (timeLeft <= timeLimit * 0.3) return { textColor: "text-orange-500", indicatorColor: "bg-orange-500" };
    return { textColor: "text-green-500", indicatorColor: "bg-green-500" };
  };

  const { textColor, indicatorColor } = getTimeStyles();

  return (
    <Card className="flex flex-col h-[70vh]">
      <CardHeader>
        <div className="flex justify-between items-center mb-2">
            <CardTitle>Cafe Role-Play</CardTitle>
            <div className={cn("flex items-center gap-2 font-bold text-lg", textColor)}>
                <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
            </div>
        </div>
        <Progress value={timeProgress} indicatorClassName={indicatorColor} />
      </CardHeader>
      <CardContent className="flex-grow overflow-y-auto p-4 space-y-4">
        {history.map((msg, index) => (
            <div key={index} className={cn("flex items-end gap-2", msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                {msg.role === 'model' && <Bot className="h-8 w-8 text-primary shrink-0" />}
                <div className={cn("max-w-md p-3 rounded-lg", msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                    <p className="text-sm">{msg.content}</p>
                </div>
            </div>
        ))}
         {isAiResponding && history.length > 0 && (
            <div className="flex items-end gap-2 justify-start">
                <Bot className="h-8 w-8 text-primary shrink-0 animate-pulse" />
                <div className="max-w-md p-3 rounded-lg bg-muted">
                    <p className="text-sm text-muted-foreground italic">typing...</p>
                </div>
            </div>
        )}
      </CardContent>
      <CardFooter className="p-4 border-t">
        <div className="flex w-full items-center space-x-2">
          <Input 
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !isAiResponding && handleSendMessage()}
            placeholder="Type your message..."
            disabled={isAiResponding}
          />
          <Button onClick={handleSendMessage} disabled={isAiResponding || !userInput.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}


export default function ReadingLearningTestPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [view, setView] = useState<'intro' | 'playing' | 'results'>('intro');

  const onConversationEnd = useCallback(async (history: ConversationMessage[]): Promise<void> => {
      if (!user) return;
      try {
          // Format history for the report generator
          const formattedHistory = history.map(h => ({
              role: h.role,
              content: [{ text: h.content }],
          }));

          const report = await generateConversationReport({
              scenario: SCENARIO_PROMPT,
              history: formattedHistory,
          });

          const reportData = {
              scenarioId: SCENARIO_ID,
              scenario: SCENARIO_PROMPT,
              history: history,
              report: report,
              createdAt: Timestamp.now(),
              userId: user.uid,
          };
          
          const newReportRef = await addDoc(collection(db, "users", user.uid, "rolePlayHistory"), reportData);
          
          router.push(`/learning/report/${newReportRef.id}`);

      } catch(error) {
          console.error("Failed to generate or save report", error);
          // Redirect to a generic error page or show a toast
          router.push('/learning/tests');
      }
  }, [user, router]);
  
  if (loading || !user) {
    return null;
  }
  
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="w-full max-w-2xl mx-auto space-y-6">
        
        {view === 'intro' && (
            <TestIntroduction
                onStartTest={() => setView('playing')}
                timeLimit={TIME_LIMIT_SECONDS}
                router={router}
            />
        )}

        {view === 'playing' && (
            <ConversationPlayer 
                timeLimit={TIME_LIMIT_SECONDS}
                onConversationEnd={onConversationEnd}
            />
        )}

      </div>
    </div>
  );
}

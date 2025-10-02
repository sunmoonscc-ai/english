
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { continueConversation } from '@/ai/flows/role-play-flow';
import { RolePlayInput } from '@/ai/flows/types';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';

import { Send, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { Scenario } from '../page';
import { Utensils, Plane } from "lucide-react";


const scenarios: Scenario[] = [
  {
    id: "cafe",
    title: "Ordering at a Cafe",
    description: "Practice ordering coffee and pastries.",
    icon: Utensils,
    href: "/learning/cafe",
    disabled: false,
    agentName: "Barista",
    welcomeMessage: "Hi there, welcome to our cafe! What can I get for you today?",
    prompt: "You are a friendly and patient barista at a cozy cafe. Your goal is to help the user practice ordering drinks and food. Be helpful and ask clarifying questions if the order is unclear.",
    instruction: "You are at a cafe. Order a drink and a pastry.",
  },
  {
    id: "airport",
    title: "Checking in at the Airport",
    description: "Practice checking in for a flight and asking for information.",
    icon: Plane,
    href: "/learning/airport",
    disabled: false,
    agentName: "Airline Staff",
    welcomeMessage: "Hello, welcome to our airline. Are you checking in for a flight today?",
    prompt: "You are a helpful airline check-in agent. Your primary goal is to assist the user with their check-in process. Ask for their destination, check their passport, and ask about their baggage. Be polite and provide clear information.",
    instruction: "You are at the airport. Check in for your flight to London and ask about the boarding time.",
  },
  {
    id: "restaurant",
    title: "Dining at a Restaurant",
    description: "Practice making a reservation and ordering a meal.",
    icon: Utensils,
    href: "/learning/restaurant",
    disabled: false,
    agentName: "Waiter",
    welcomeMessage: "Good evening, welcome to our restaurant! Do you have a reservation?",
    prompt: "You are a professional and friendly waiter at a mid-range restaurant. Your job is to take the user's order, suggest specials, and answer questions about the menu. The user might want to make a reservation first.",
    instruction: "You want to have dinner. First, make a reservation for two, and then order a main course and a drink.",
  },
];


type Message = {
    role: 'user' | 'model' | 'system' | 'confirmation';
    content: string;
};

const TIME_LIMIT_SECONDS = 60;

const TestIntroduction = ({ onStartTest, scenario }: { onStartTest: () => void, scenario: Scenario }) => {
    return (
        <Card className="text-center max-w-xl">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl">{scenario.title}</CardTitle>
                <CardDescription>
                    with {scenario.agentName}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <p className="text-lg">
                        The role-play will last for <span className="font-bold">{TIME_LIMIT_SECONDS}</span> seconds.
                </p>
                <p className="text-muted-foreground">{scenario.instruction}</p>
                <p className="text-muted-foreground">Please press the button below when you are ready.</p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    Start Conversation
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => window.history.back()}>Back to Scenarios</Button>
            </CardFooter>
        </Card>
    );
};


export default function RolePlayingPage() {
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { user } = useAuth();
    
    const [view, setView] = useState<'intro' | 'chatting'>('intro');
    const [scenario, setScenario] = useState<Scenario | null>(null);
    const [history, setHistory] = useState<Message[]>([]);
    const [userInput, setUserInput] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [isWaitingForContinuation, setIsWaitingForContinuation] = useState(false);
    const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SECONDS);
    const [docId, setDocId] = useState<string | null>(null);


    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);

    const scenarioId = params.id as string;

    useEffect(() => {
        const currentScenario = scenarios.find(s => s.id === scenarioId);
        if (currentScenario) {
            setScenario(currentScenario);
        } else {
            toast({ variant: 'destructive', title: 'Error', description: 'Scenario not found.'});
            router.replace('/learning');
        }
    }, [scenarioId, router, toast]);

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [history]);
    
    const finishConversation = useCallback(() => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (!docId) { 
            router.push('/learning');
            return;
        }
        router.push(`/learning/report/${docId}`);
    }, [docId, router]);


    useEffect(() => {
        if (view !== 'chatting') return;

        timerRef.current = setInterval(() => {
            setTimeLeft(prevTime => {
                if (prevTime <= 1) {
                    if(timerRef.current) clearInterval(timerRef.current);
                    finishConversation();
                    return 0;
                }
                return prevTime - 1;
            });
        }, 1000);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [view, finishConversation]);


    const handleStart = async () => {
        if (!scenario || !user) return;
        
        const initialHistory: Message[] = [{ role: 'model', content: scenario.welcomeMessage }];
        setHistory(initialHistory);
        
        try {
            const conversationData = {
                userId: user.uid,
                scenarioId: scenario.id,
                scenarioTitle: scenario.title,
                history: initialHistory.filter(m => m.role !== 'confirmation'),
                date: serverTimestamp(),
            };
            const newDocRef = await addDoc(collection(db, `users/${user.uid}/rolePlays`), conversationData);
            setDocId(newDocRef.id);
            setView('chatting');
        } catch (error) {
            console.error("Error starting conversation:", error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "Failed to start the conversation. Please try again."
            });
        }
    };

    const handleSendMessage = async () => {
        if (!userInput.trim() || isSending || !docId) return;

        const newUserMessage: Message = { role: 'user', content: userInput.trim() };
        const currentHistory = [...history, newUserMessage];
        setHistory(currentHistory);
        setUserInput('');
        setIsSending(true);

        try {
            const docRef = doc(db, `users/${user.uid}/rolePlays`, docId);
            await setDoc(docRef, { history: currentHistory.filter(m => m.role !== 'confirmation') }, { merge: true });

            const confirmationMessage: Message = { role: 'confirmation', content: `Saved: ${newUserMessage.content}` };
            setHistory([...currentHistory, confirmationMessage]);
            setIsWaitingForContinuation(true);

        } catch (error) {
             console.error("Error saving message:", error);
            const errorMessage: Message = {
                role: 'model',
                content: "An error occurred while saving your message. Please try again.",
            };
            setHistory([...currentHistory, errorMessage]);
        } finally {
            setIsSending(false);
        }
    };

    const handleContinue = async () => {
        if (isSending || !scenario || !docId) return;

        setIsSending(true);
        setIsWaitingForContinuation(false);

        // Remove confirmation message before sending to AI
        const historyForAI = history.filter(m => m.role !== 'confirmation');
        
        // Add a temporary "..." message for AI response
        setHistory([...historyForAI, { role: 'model', content: '...' }]);

        try {
            const input: RolePlayInput = {
                scenarioPrompt: scenario.prompt,
                history: historyForAI.map(m => ({role: m.role as 'user' | 'model', content: m.content})),
            };
            
            const result = await continueConversation(input);
            let finalHistory: Message[];

            if (result.response) {
                const aiMessage: Message = { role: 'model', content: result.response };
                finalHistory = [...historyForAI, aiMessage];
            } else {
                throw new Error("AI did not provide a response.");
            }
            
            setHistory(finalHistory);

            // Update the document in Firestore with the new AI response
            const docRef = doc(db, `users/${user.uid}/rolePlays`, docId);
            await setDoc(docRef, { history: finalHistory.filter(m => m.role !== 'confirmation') }, { merge: true });

        } catch (error) {
            console.error(error);
            const errorMessage: Message = {
                role: 'model',
                content: "An error occurred while generating a response. Please try again.",
            };
            // Replace the "..." with the error message
            setHistory([...historyForAI, errorMessage]);
        } finally {
            setIsSending(false);
        }
    }
    
    const timeProgress = (timeLeft / TIME_LIMIT_SECONDS) * 100;
    const getTimeProgressColor = () => {
        if (timeLeft <= 10) return "bg-red-500";
        if (timeLeft <= 20) return "bg-orange-500";
        return "bg-primary";
    };

    if (!scenario) {
        return null;
    }
    
    if (view === 'intro') {
        return (
             <div className="container mx-auto flex h-full items-center justify-center p-4">
                <TestIntroduction onStartTest={handleStart} scenario={scenario} />
            </div>
        );
    }

    return (
        <div className="container mx-auto flex h-full max-h-screen flex-col p-4 md:p-6">
            <Card className="flex flex-1 flex-col">
                <CardHeader className="border-b">
                    <div className="flex justify-between items-center mb-2">
                        <div>
                            <CardTitle>{scenario.title}</CardTitle>
                            <CardDescription>with {scenario.agentName}</CardDescription>
                        </div>
                        <div className={cn("flex items-center gap-2 font-bold text-lg", timeLeft <= 10 ? 'text-red-500' : timeLeft <= 20 ? 'text-orange-500' : 'text-primary')}>
                            <div className="relative flex items-center">
                                <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                                {timeLeft <= 10 && <Timer className="absolute h-5 w-5" />}
                            </div>
                            <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                        </div>
                    </div>
                     <Progress value={timeProgress} className="h-2" indicatorClassName={getTimeProgressColor()} />
                </CardHeader>
                <CardContent ref={chatContainerRef} className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
                    {history.map((msg, index) => (
                        <div key={index} className={cn("flex", msg.role === 'user' || msg.role === 'confirmation' ? 'justify-end' : 'justify-start')}>
                           <div className={cn(
                                "max-w-[75%] rounded-lg px-4 py-2",
                                msg.role === 'user' ? 'bg-primary text-primary-foreground' :
                                msg.role === 'confirmation' ? 'bg-green-100 text-green-800 text-sm italic' :
                                msg.role === 'model' && msg.content === '...' ? 'bg-muted animate-pulse' : 'bg-muted'
                            )}>
                                {msg.content}
                            </div>
                        </div>
                    ))}
                </CardContent>
                <CardFooter className="border-t p-4 md:p-6">
                   {isWaitingForContinuation ? (
                        <div className="flex w-full items-center justify-end">
                            <Button onClick={handleContinue} disabled={isSending}>
                                Continue
                            </Button>
                        </div>
                    ) : (
                        <div className="flex w-full items-center space-x-2">
                             <Button onClick={finishConversation} variant="destructive" disabled={isSending}>
                                Finish
                            </Button>
                            <Input
                                type="text"
                                placeholder="Type your message..."
                                value={userInput}
                                onChange={(e) => setUserInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                                disabled={isSending}
                            />
                            <Button onClick={handleSendMessage} disabled={isSending || !userInput.trim()}>
                                <Send className="h-4 w-4" />
                                <span className="sr-only">Send</span>
                            </Button>
                        </div>
                    )}
                </CardFooter>
            </Card>
        </div>
    );
}

    
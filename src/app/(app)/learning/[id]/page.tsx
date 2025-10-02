
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { continueConversation } from '@/ai/flows/role-play-flow';
import { RolePlayInput } from '@/ai/flows/types';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';

import { Loader2, Send, Timer, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { Scenario } from '../page';
import { useLoading } from '@/contexts/loading-context';

type Message = {
    role: 'user' | 'model' | 'system';
    content: string;
};

const TIME_LIMIT_SECONDS = 60;

const TestIntroduction = ({ onStartTest, scenario }: { onStartTest: () => void, scenario: Scenario }) => {
    return (
        <Card className="text-center max-w-xl">
            <CardHeader>
                <Timer className="mx-auto h-16 w-16 text-primary" />
                <CardTitle className="text-3xl"><Translatable>{scenario.situation}</Translatable></CardTitle>
                <CardDescription>
                    <Translatable>with</Translatable> {scenario.agentName}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <p className="text-lg">
                    <Translatable>
                        The role-play will last for <span className="font-bold">{TIME_LIMIT_SECONDS}</span> seconds.
                    </Translatable>
                </p>
                <p className="text-muted-foreground"><Translatable>{scenario.instruction}</Translatable></p>
                <p className="text-muted-foreground"><Translatable>Please press the button below when you are ready.</Translatable></p>
            </CardContent>
            <CardFooter className="flex-col gap-4">
                <Button onClick={onStartTest} size="lg">
                    <Translatable>Start Conversation</Translatable>
                </Button>
                 <Button variant="ghost" size="sm" onClick={() => window.history.back()}><Translatable>Back to Scenarios</Translatable></Button>
            </CardFooter>
        </Card>
    );
};


export default function RolePlayingPage() {
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { user } = useAuth();
    const { withLoading } = useLoading();
    
    const [view, setView] = useState<'intro' | 'chatting'>('intro');
    const [scenario, setScenario] = useState<Scenario | null>(null);
    const [history, setHistory] = useState<Message[]>([]);
    const [userInput, setUserInput] = useState('');
    const [isSending, setIsSending] = useState(false);
    const [timeLeft, setTimeLeft] = useState(TIME_LIMIT_SECONDS);

    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const chatContainerRef = useRef<HTMLDivElement>(null);

    const scenarioId = params.id as string;

    useEffect(() => {
        const fetchScenario = async () => {
            if (!scenarioId) return;
            await withLoading(async () => {
                try {
                    const scenarioDoc = await getDoc(doc(db, "rolePlayingScenarios", scenarioId));
                    if (scenarioDoc.exists()) {
                        setScenario({ id: scenarioDoc.id, ...scenarioDoc.data() } as Scenario);
                    } else {
                        toast({ variant: 'destructive', title: 'Error', description: 'Scenario not found.'});
                        router.replace('/learning');
                    }
                } catch (error) {
                     toast({ variant: 'destructive', title: 'Error', description: 'Failed to load scenario.'});
                     router.replace('/learning');
                }
            });
        };
        fetchScenario();
    }, [scenarioId, router, toast, withLoading]);

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [history]);
    
    const finishConversation = useCallback(async () => {
        if (timerRef.current) clearInterval(timerRef.current);
        if (!user || !scenario || history.length <= 1) { // 1 for the initial welcome message
            router.push('/learning');
            return;
        }

        await withLoading(async () => {
            setIsSending(true); // Show loading state
            toast({ title: "Conversation Over", description: "Generating your report..." });

            try {
                const conversationData = {
                    userId: user.uid,
                    scenarioId: scenario.id,
                    scenarioTitle: scenario.situation,
                    history,
                    date: serverTimestamp(),
                };

                const docRef = await addDoc(collection(db, `users/${user.uid}/rolePlays`), conversationData);
                
                router.push(`/learning/report/${docRef.id}`);

            } catch (error) {
                console.error("Error saving conversation:", error);
                toast({
                    variant: "destructive",
                    title: "Error",
                    description: "Failed to save your conversation. Please try again."
                });
                setIsSending(false);
                router.push('/learning');
            }
        });
    }, [user, scenario, history, router, toast, withLoading]);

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


    const handleStart = () => {
        if (!scenario) return;
        setHistory([{ role: 'model', content: scenario.welcomeMessage }]);
        setView('chatting');
    };

    const handleSendMessage = async () => {
        if (!userInput.trim() || isSending || !scenario) return;

        const newUserMessage: Message = { role: 'user', content: userInput.trim() };
        const newHistory = [...history, newUserMessage];
        setHistory(newHistory);
        setUserInput('');
        setIsSending(true);

        try {
            const input: RolePlayInput = {
                scenarioPrompt: scenario.prompt,
                history: newHistory.map(m => ({role: m.role as 'user' | 'model', content: m.content})),
            };
            
            const result = await continueConversation(input);

            if (result.response) {
                const aiMessage: Message = { role: 'model', content: result.response };
                setHistory(prev => [...prev, aiMessage]);
            } else {
                throw new Error("AI did not provide a response.");
            }
        } catch (error) {
            console.error(error);
            toast({
                variant: 'destructive',
                title: 'An error occurred',
                description: 'Could not get a response from the AI.',
            });
            setHistory(history); // Revert history
        } finally {
            setIsSending(false);
        }
    };
    
    const timeProgress = (timeLeft / TIME_LIMIT_SECONDS) * 100;
    const getTimeProgressColor = () => {
        if (timeLeft <= 10) return "bg-red-500";
        if (timeLeft <= 20) return "bg-orange-500";
        return "bg-green-500";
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
                            <CardTitle><Translatable>{scenario.situation}</Translatable></CardTitle>
                            <CardDescription><Translatable>with</Translatable> {scenario.agentName}</CardDescription>
                        </div>
                        <div className={cn("flex items-center gap-2 font-bold text-lg", timeLeft <= 10 ? 'text-red-500' : timeLeft <= 20 ? 'text-orange-500' : 'text-green-500')}>
                            <Timer className={cn("h-5 w-5", { "animate-ping": timeLeft <= 10 })}/>
                            <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
                        </div>
                    </div>
                     <Progress value={timeProgress} className="h-2" indicatorClassName={getTimeProgressColor()} />
                </CardHeader>
                <CardContent ref={chatContainerRef} className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
                    {history.map((msg, index) => (
                        <div key={index} className={cn("flex", msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                            <div className={cn("max-w-[75%] rounded-lg px-4 py-2", msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                                {msg.content}
                            </div>
                        </div>
                    ))}
                    {isSending && (
                        <div className="flex justify-start">
                            <div className="bg-muted rounded-lg px-4 py-2 flex items-center">
                                <Loader2 className="h-5 w-5 animate-spin"/>
                            </div>
                        </div>
                    )}
                </CardContent>
                <CardFooter className="border-t p-4 md:p-6">
                    <div className="flex w-full items-center space-x-2">
                         <Button onClick={finishConversation} variant="destructive" disabled={isSending}>
                            <Translatable>Finish.</Translatable>
                        </Button>
                        <Input
                            type="text"
                            placeholder="Type your message..."
                            value={userInput}
                            onChange={(e) => setUserInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            disabled={isSending}
                        />
                        <Button onClick={handleSendMessage} disabled={isSending}>
                            {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            <span className="sr-only">Send</span>
                        </Button>
                    </div>
                </CardFooter>
            </Card>
        </div>
    );
}

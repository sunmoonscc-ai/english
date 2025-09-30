
"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { scenarios, Scenario } from '../page';
import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { continueConversation } from '@/ai/flows/role-play-flow';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { doc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';

type Message = {
    role: 'user' | 'model';
    content: string;
};

// Custom hook for typing effect
const useTypingEffect = (text: string, speed = 20, isFinished: boolean) => {
    const [typedText, setTypedText] = useState('');
    const currentIndexRef = useRef(0);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (!isFinished) {
            setTypedText('');
            currentIndexRef.current = 0;
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
            }
        } else {
            if (typedText.length < text.length) {
                intervalRef.current = setInterval(() => {
                    if (currentIndexRef.current < text.length) {
                        setTypedText(prev => prev + text[currentIndexRef.current]);
                        currentIndexRef.current++;
                    } else {
                        if (intervalRef.current) clearInterval(intervalRef.current);
                    }
                }, speed);
            }
        }
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [text, speed, isFinished]);

    return isFinished ? typedText : '';
};

const ModelMessage = ({ content }: { content: string }) => {
    const [isFinished, setIsFinished] = useState(false);
    const typedContent = useTypingEffect(content, 20, isFinished);
    
    useEffect(() => {
      // This is a bit of a hack to get the typing effect to restart
      // when a new message with the same content is streamed.
      // A more robust solution might involve message IDs.
      setIsFinished(false);
      const timer = setTimeout(() => setIsFinished(true), 50);
      return () => clearTimeout(timer);
    }, [content]);

    return <p className="text-base">{typedContent}</p>;
}

export default function RolePlayingPage() {
    const router = useRouter();
    const params = useParams();
    const { user } = useAuth();
    const { toast } = useToast();
    const [scenario, setScenario] = useState<Scenario | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [userInput, setUserInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [timeLeft, setTimeLeft] = useState(60);
    const [isStarted, setIsStarted] = useState(false);
    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const scenarioId = Number(params.id);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const isEnding = useRef(false);

    useEffect(() => {
        const currentScenario = scenarios.find(s => s.id === scenarioId);
        if (currentScenario) {
            setScenario(currentScenario);
        } else {
            router.replace('/learning');
        }
    }, [scenarioId, router]);

    const endConversation = useCallback(async () => {
        if (isEnding.current) return;
        isEnding.current = true;
        setIsLoading(true);

        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        
        if (!user || !scenario) {
            router.push('/learning');
            return;
        }

        toast({
            title: "Conversation Ended",
            description: "Generating your report...",
        });

        try {
            // Filter out initial welcome message if it's the only AI message
            const userMessages = messages.filter(m => m.role === 'user');
            if (userMessages.length === 0) {
                 toast({
                    variant: "destructive",
                    title: "No Conversation",
                    description: "You need to have a conversation to get a report.",
                });
                router.push('/learning');
                return;
            }

            // Save conversation to Firestore
            const reportRef = await addDoc(collection(db, `users/${user.uid}/rolePlays`), {
                scenarioId: scenario.id,
                scenarioTitle: scenario.title,
                history: messages,
                date: serverTimestamp(),
            });
            
            router.push(`/learning/report/${reportRef.id}`);

        } catch (error) {
            console.error("Failed to save conversation:", error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "Could not save your conversation. Please try again.",
            });
            setIsLoading(false);
            isEnding.current = false;
        }
    }, [messages, router, scenario, user, toast]);

    useEffect(() => {
        if (isStarted && timeLeft > 0) {
            timerRef.current = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
            return () => {
                if (timerRef.current) clearTimeout(timerRef.current);
            };
        } else if (isStarted && timeLeft === 0) {
            endConversation();
        }
    }, [timeLeft, isStarted, endConversation]);


    const formatTime = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
    };

    const handleStart = () => {
        if (scenario) {
            setMessages([{ role: 'model', content: scenario.welcomeMessage }]);
            setIsStarted(true);
        }
    };

    const scrollToBottom = () => {
        if (scrollAreaRef.current) {
            setTimeout(() => {
                 const viewport = scrollAreaRef.current?.querySelector('div[data-radix-scroll-area-viewport]');
                if (viewport) {
                    viewport.scrollTop = viewport.scrollHeight;
                }
            }, 100);
        }
    };
    
    useEffect(() => {
        scrollToBottom();
    }, [messages, isLoading]);


    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!userInput.trim() || isLoading || !scenario) return;

        const newUserMessage: Message = { role: 'user', content: userInput };
        const newHistory = [...messages, newUserMessage];
        
        setMessages(newHistory);
        setUserInput('');
        setIsLoading(true);

        try {
            const result = await continueConversation({
                scenarioPrompt: scenario.prompt,
                history: newHistory,
            });
            
            if (result.response) {
                const aiMessage: Message = { role: 'model', content: result.response };
                setMessages(prev => [...prev, aiMessage]);
            }
        } catch (error) {
            console.error("Error continuing conversation:", error);
            const errorMessage: Message = { role: 'model', content: "Sorry, I encountered an error. Please try again." };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    if (!scenario || !user) {
        return (
            <div className="flex h-full w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }
    
    if (!isStarted) {
        const Icon = scenario.icon;
        return (
            <div className="container mx-auto flex h-full items-center justify-center p-4">
                <Card className="max-w-xl text-center">
                    <CardHeader className="items-center">
                        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary mb-4">
                           <Icon className="h-12 w-12 text-primary" />
                        </div>
                        <CardTitle className="text-2xl"><Translatable>{scenario.title}</Translatable></CardTitle>
                        <CardDescription><Translatable>with</Translatable> {scenario.agentName}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground"><Translatable>{scenario.instruction}</Translatable></p>
                    </CardContent>
                    <CardFooter className="flex-col gap-4">
                        <Button onClick={handleStart} size="lg"><Translatable>Start Conversation</Translatable></Button>
                        <Button variant="ghost" size="sm" onClick={() => router.push('/learning')}><Translatable>Back to Scenarios</Translatable></Button>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex h-screen flex-col">
            <header className="flex items-center justify-between border-b p-4">
                <Button variant="ghost" size="icon" onClick={() => router.push('/learning')}>
                    <ArrowLeft />
                </Button>
                <div className="text-center">
                    <h1 className="text-xl font-bold"><Translatable>{scenario.title}</Translatable></h1>
                    <p className="text-sm text-muted-foreground"><Translatable>with</Translatable> {scenario.agentName}</p>
                </div>
                <div className="w-24 text-right">
                    <div className="text-lg font-bold text-primary">
                        {formatTime(timeLeft)}
                    </div>
                    <Button variant="link" size="sm" onClick={endConversation} disabled={isLoading} className="p-0 h-auto text-muted-foreground">
                        <Translatable>End Now</Translatable>
                    </Button>
                </div>
            </header>

            <main className="flex-1 overflow-hidden">
                 <ScrollArea className="h-full p-4" ref={scrollAreaRef}>
                    <div className="space-y-4">
                        {messages.map((message, index) => (
                            <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`rounded-lg border p-3 max-w-[75%] ${message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                                    <p className="text-sm font-semibold mb-1">
                                        {message.role === 'user' ? user.displayName : scenario.agentName}
                                    </p>
                                    {message.role === 'model' ? (
                                        <ModelMessage content={message.content} />
                                    ) : (
                                        <p className="text-base">{message.content}</p>
                                    )}
                                </div>
                            </div>
                        ))}
                         {isLoading && (
                            <div className="flex justify-start">
                                <div className="max-w-[75%] rounded-lg border p-3 bg-muted">
                                    <p className="text-sm font-semibold mb-1">{scenario.agentName}</p>
                                    <div className="flex items-center space-x-2">
                                        <Loader2 className="h-5 w-5 animate-spin" />
                                        <span>Typing...</span>
                                    </div>
                                </div>
                            </div>
                        )}
                        {isEnding.current && !isLoading && (
                            <div className="flex flex-col items-center justify-center p-8 text-center">
                                <Loader2 className="h-8 w-8 animate-spin mb-4" />
                                <p className="font-semibold text-lg"><Translatable>Conversation Ended</Translatable></p>
                                <p className="text-muted-foreground"><Translatable>Please wait while we generate your report...</Translatable></p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </main>

            <footer className="border-t p-4">
                <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
                    <Input
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder="Type your message in English..."
                        className="flex-1"
                        disabled={isLoading}
                        autoComplete="off"
                    />
                    <Button type="submit" size="icon" disabled={isLoading || !userInput.trim()}>
                        <Send className="h-4 w-4" />
                    </Button>
                </form>
            </footer>
        </div>
    );
}

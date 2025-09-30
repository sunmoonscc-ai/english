
"use client";

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { scenarios, Scenario } from '../page';
import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { continueConversation } from '@/ai/flows/role-play-flow';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

type Message = {
    role: 'user' | 'model';
    content: string;
};

export default function RolePlayingPage() {
    const router = useRouter();
    const params = useParams();
    const { user } = useAuth();
    const [scenario, setScenario] = useState<Scenario | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [userInput, setUserInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [timeLeft, setTimeLeft] = useState(60);
    const [isStarted, setIsStarted] = useState(false);
    const scrollAreaRef = useRef<HTMLDivElement>(null);
    const scenarioId = Number(params.id);

    useEffect(() => {
        const currentScenario = scenarios.find(s => s.id === scenarioId);
        if (currentScenario) {
            setScenario(currentScenario);
        } else {
            router.replace('/learning');
        }
    }, [scenarioId, router]);

    useEffect(() => {
        if (isStarted && timeLeft > 0) {
            const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
            return () => clearTimeout(timer);
        } else if (isStarted && timeLeft === 0) {
            // TODO: Handle conversation end and navigate to report page
            console.log("Time's up! Navigating to report page.");
            // For now, let's navigate back to the learning page.
            // Replace with `/learning/report/${scenarioId}` later.
            router.push(`/learning`);
        }
    }, [timeLeft, isStarted, router, scenarioId]);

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
    }, [messages]);


    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!userInput.trim() || isLoading || !scenario) return;

        const newUserMessage: Message = { role: 'user', content: userInput };
        const newMessages = [...messages, newUserMessage];
        setMessages(newMessages);
        setUserInput('');
        setIsLoading(true);

        try {
            const result = await continueConversation({
                scenarioPrompt: scenario.prompt,
                history: newMessages,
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
                        <CardTitle className="text-2xl">{scenario.title}</CardTitle>
                        <CardDescription>with {scenario.agentName}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="text-muted-foreground">{scenario.instruction}</p>
                    </CardContent>
                    <CardFooter className="flex justify-center">
                        <Button onClick={handleStart} size="lg">Start Conversation</Button>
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
                    <h1 className="text-xl font-bold">{scenario.title}</h1>
                    <p className="text-sm text-muted-foreground">with {scenario.agentName}</p>
                </div>
                <div className="w-20 text-right text-lg font-bold text-primary">
                    {formatTime(timeLeft)}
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
                                    <p className="text-base">{message.content}</p>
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
                        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    </Button>
                </form>
            </footer>
        </div>
    );
}

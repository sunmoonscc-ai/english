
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
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const scenarioId = Number(params.id);
        const currentScenario = scenarios.find(s => s.id === scenarioId);
        if (currentScenario) {
            setScenario(currentScenario);
            // AI starts the conversation
            setMessages([{ role: 'model', content: currentScenario.welcomeMessage }]);
        } else {
            // Redirect if scenario not found
            router.replace('/learning');
        }
    }, [params.id, router]);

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
            // Optionally, add an error message to the chat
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
                <div className="w-10"></div>
            </header>

            <main className="flex-1 overflow-hidden">
                 <ScrollArea className="h-full p-4" ref={scrollAreaRef}>
                    <div className="space-y-4">
                        {messages.map((message, index) => (
                            <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className="max-w-[75%] rounded-lg border p-3">
                                    <p className="text-sm font-semibold mb-1">
                                        {message.role === 'user' ? user.displayName : scenario.agentName}
                                    </p>
                                    <p className="text-base">{message.content}</p>
                                </div>
                            </div>
                        ))}
                         {isLoading && (
                            <div className="flex justify-start">
                                <div className="max-w-[75%] rounded-lg border p-3">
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


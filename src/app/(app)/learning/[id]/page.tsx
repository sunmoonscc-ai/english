
"use client";

import { useState, useEffect, useRef, useCallback, useReducer, FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { scenarios, Scenario } from '../page';
import { ArrowLeft, Loader2, Send, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { continueConversation } from '@/ai/flows/role-play-flow';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { doc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';

const IS_TEST_MODE = true; // Set to true to enable AI self-chat test mode

type Message = {
    role: 'user' | 'model';
    content: string;
};

type ConversationState = {
  messages: Message[];
  isLoading: boolean;
};

type ConversationAction =
  | { type: 'START_CONVERSATION'; payload: { initialMessage: Message } }
  | { type: 'ADD_USER_MESSAGE_AND_START_LOADING'; payload: Message }
  | { type: 'ADD_MODEL_MESSAGE_AND_END_LOADING'; payload: Message }
  | { type: 'END_CONVERSATION_LOADING' };

function conversationReducer(state: ConversationState, action: ConversationAction): ConversationState {
  switch (action.type) {
    case 'START_CONVERSATION':
      return {
        messages: [action.payload.initialMessage],
        isLoading: false,
      };
    case 'ADD_USER_MESSAGE_AND_START_LOADING':
      return {
        messages: [...state.messages, action.payload],
        isLoading: true,
      };
    case 'ADD_MODEL_MESSAGE_AND_END_LOADING':
      return {
        messages: [...state.messages, action.payload],
        isLoading: false,
      };
    case 'END_CONVERSATION_LOADING':
        return { ...state, isLoading: true };
    default:
      return state;
  }
}

export default function RolePlayingPage() {
    const router = useRouter();
    const params = useParams();
    const { user } = useAuth();
    const { toast } = useToast();
    const [scenario, setScenario] = useState<Scenario | null>(null);
    const [userInput, setUserInput] = useState('');
    const [timeLeft, setTimeLeft] = useState(60); // 1 minute timer
    const [isStarted, setIsStarted] = useState(false);
    
    const [{ messages, isLoading }, dispatch] = useReducer(conversationReducer, {
      messages: [],
      isLoading: false,
    });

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
        dispatch({ type: 'END_CONVERSATION_LOADING' });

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
            const userMessages = messages.filter(m => m.role === 'user');
            if (userMessages.length === 0 && !IS_TEST_MODE) {
                 toast({
                    variant: "destructive",
                    title: "No Conversation",
                    description: "You need to have a conversation to get a report.",
                });
                router.push('/learning');
                return;
            }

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
            dispatch({ type: 'START_CONVERSATION', payload: { initialMessage: { role: 'model', content: scenario.welcomeMessage }} });
            setIsStarted(true);
            setTimeLeft(60);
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

    const runAiTurn = async (currentHistory: Message[], role: 'user' | 'model', promptOverride?: string) => {
        if (!scenario) return null;
        
        let turnPrompt = scenario.prompt;
        if(role === 'user') {
            turnPrompt = `You are a student learning English. Based on the scenario, ask a question or make a statement. Scenario: ${scenario.instruction}`;
        }
        if(promptOverride) {
            turnPrompt = promptOverride;
        }

        try {
            const result = await continueConversation({
                scenarioPrompt: turnPrompt,
                history: currentHistory,
                role,
            });
            return result.response || `Sorry, I encountered an error during a ${role} turn. Please try again.`;
        } catch (error) {
            console.error(`Error during ${role} turn:`, error);
            return `Sorry, I encountered a critical error during a ${role} turn.`;
        }
    };

    useEffect(() => {
        if (IS_TEST_MODE && isStarted && scenario) {
            const runTestConversation = async () => {
                let currentHistory: Message[] = [{ role: 'model', content: scenario.welcomeMessage }];

                for (let i = 0; i < 3; i++) { // 3 turns of conversation
                    // AI plays the user
                    const userPrompt = `You are an English learner. Based on the conversation so far, what would you say next? The original scenario was: "${scenario.instruction}". Keep your response as a user would.`;
                    const userResponse = await runAiTurn(currentHistory, 'user', userPrompt);
                    if(!userResponse) break;

                    const userMessage: Message = { role: 'user', content: userResponse };
                    dispatch({ type: 'ADD_USER_MESSAGE_AND_START_LOADING', payload: userMessage });
                    currentHistory.push(userMessage);
                    
                    // Wait a bit to simulate user typing and for state to update
                    await new Promise(resolve => setTimeout(resolve, 1000));

                    // AI plays the model
                    const modelResponse = await runAiTurn(currentHistory, 'model');
                    if(!modelResponse) break;

                    const modelMessage: Message = { role: 'model', content: modelResponse };
                    dispatch({ type: 'ADD_MODEL_MESSAGE_AND_END_LOADING', payload: modelMessage });
                    currentHistory.push(modelMessage);

                    // Wait a bit to simulate model typing and for state to update
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
                
                // After the loop, explicitly set loading to false.
                dispatch({ type: 'ADD_MODEL_MESSAGE_AND_END_LOADING', payload: {role: 'model', content: 'Test finished.'} });
            };

            runTestConversation();
        }
    }, [isStarted, scenario]);


    const handleSendMessage = async (e: FormEvent) => {
        e.preventDefault();
        if (IS_TEST_MODE || !userInput.trim() || isLoading || !scenario) return;

        const newUserMessage: Message = { role: 'user', content: userInput };
        setUserInput('');
        
        dispatch({ type: 'ADD_USER_MESSAGE_AND_START_LOADING', payload: newUserMessage });
        const newHistory = [...messages, newUserMessage];

        const modelResponse = await runAiTurn(newHistory, 'model');
        if (modelResponse) {
            const modelMessage: Message = { role: 'model', content: modelResponse };
            dispatch({ type: 'ADD_MODEL_MESSAGE_AND_END_LOADING', payload: modelMessage });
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
                        {IS_TEST_MODE && (
                            <div className="mt-4 p-3 rounded-md bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm">
                                <div className="flex items-center gap-2">
                                    <Bot className="h-5 w-5" />
                                    <p><span className="font-bold">Test Mode Active:</span> AI will chat with itself.</p>
                                </div>
                            </div>
                        )}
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
                    <Button variant="link" size="sm" onClick={endConversation} disabled={isLoading && !isEnding.current} className="p-0 h-auto text-muted-foreground">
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
                                        {message.role === 'user' ? (user.displayName || 'You') : scenario.agentName}
                                    </p>
                                    <p className="whitespace-pre-wrap text-base">{message.content}</p>
                                </div>
                            </div>
                        ))}
                         {isLoading && !isEnding.current && (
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
                        {isEnding.current && (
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
                        placeholder={IS_TEST_MODE ? "AI is in control..." : "Type your message in English..."}
                        className="flex-1"
                        disabled={isLoading || IS_TEST_MODE}
                        autoComplete="off"
                    />
                    <Button type="submit" size="icon" disabled={isLoading || !userInput.trim() || IS_TEST_MODE}>
                        <Send className="h-4 w-4" />
                    </Button>
                </form>
            </footer>
        </div>
    );
}

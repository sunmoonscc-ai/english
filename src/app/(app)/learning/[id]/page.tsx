
"use client";

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { scenarios, Scenario } from '../page';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';

export default function RolePlayingPage() {
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const [scenario, setScenario] = useState<Scenario | null>(null);

    const scenarioId = Number(params.id);

    useEffect(() => {
        const currentScenario = scenarios.find(s => s.id === scenarioId);
        if (currentScenario) {
            setScenario(currentScenario);
        } else {
            router.replace('/learning');
        }
    }, [scenarioId, router]);

    const handleStart = () => {
        toast({
            description: "현재 준비중입니다.",
        });
    };

    if (!scenario) {
        return (
            <div className="flex h-full w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }
    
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

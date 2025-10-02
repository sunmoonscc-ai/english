
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter, useSearchParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, addDoc, setDoc, getDoc, doc, serverTimestamp } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { generateScenario } from '@/ai/flows/generate-scenario-flow';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const scenarioFormSchema = z.object({
  place: z.string().min(1, 'Place is required.'),
  situation: z.string().min(1, 'Situation is required.'),
  hasInstruction: z.boolean(),
  instruction: z.string().optional(),
}).refine(data => {
    if (data.hasInstruction) {
        return data.instruction && data.instruction.length > 0;
    }
    return true;
}, {
    message: 'Instruction is required when checked.',
    path: ['instruction'],
});


type ScenarioFormValues = z.infer<typeof scenarioFormSchema>;

export default function ManageLearningFormPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    const scenarioId = searchParams.get('id');

    const form = useForm<ScenarioFormValues>({
        resolver: zodResolver(scenarioFormSchema),
        defaultValues: {
            place: '',
            situation: '',
            hasInstruction: false,
            instruction: '',
        },
    });
    
    const fetchScenario = useCallback(async (id: string) => {
        try {
            const docRef = doc(db, 'rolePlayingScenarios', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                form.reset({
                    place: data.place || '',
                    situation: data.situation || '',
                    hasInstruction: !!data.instruction,
                    instruction: data.instruction || '',
                });
            } else {
                toast({ variant: 'destructive', title: 'Error', description: 'Scenario not found.' });
                router.replace('/manage-learning');
            }
        } catch (error) {
             toast({ variant: 'destructive', title: 'Error', description: 'Failed to load scenario data.' });
        }
    }, [form, router, toast]);

    useEffect(() => {
        if (scenarioId) {
            fetchScenario(scenarioId);
        }
    }, [scenarioId, fetchScenario]);

    const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

    useEffect(() => {
        if (!loading && !isAdmin) {
            router.replace('/dashboard');
        }
    }, [user, loading, router, isAdmin]);

    const getIconForPlace = (place: string): string => {
        const placeLower = place.toLowerCase();
        const matchingImage = PlaceHolderImages.find(img => placeLower.includes(img.id));
        return matchingImage ? matchingImage.id : 'office'; // Default icon
    };

    const onSubmit = async (data: ScenarioFormValues) => {
        setIsSubmitting(true);
        try {
            const aiResult = await generateScenario({
                place: data.place,
                situation: data.situation,
            });

            if (!aiResult || !aiResult.agentName || !aiResult.welcomeMessage || !aiResult.prompt) {
                throw new Error("AI failed to generate required scenario fields.");
            }

            const finalData = {
                place: data.place,
                situation: data.situation,
                instruction: data.hasInstruction ? data.instruction : "",
                agentName: aiResult.agentName,
                welcomeMessage: aiResult.welcomeMessage,
                prompt: aiResult.prompt,
                icon: getIconForPlace(data.place),
                createdAt: serverTimestamp(),
            };
            
            if (scenarioId) {
                const scenarioDocRef = doc(db, 'rolePlayingScenarios', scenarioId);
                await setDoc(scenarioDocRef, finalData, { merge: true });
                toast({ title: 'Success', description: 'Scenario updated successfully.' });
            } else {
                await addDoc(collection(db, 'rolePlayingScenarios'), finalData);
                toast({ title: 'Success', description: 'Scenario created successfully.' });
            }
            
            router.push('/manage-learning');

        } catch (error) {
            console.error('Error saving scenario:', error);
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Could not save the scenario.',
            });
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const hasInstruction = form.watch('hasInstruction');

    if (loading || !isAdmin) {
        return null;
    }

    return (
        <div className="container mx-auto p-4 md:p-8">
            <Card>
                <CardHeader>
                    <CardTitle>{scenarioId ? 'Edit Scenario' : 'Add New Scenario'}</CardTitle>
                    <CardDescription>
                        Fill in the details to create or update a role-playing scenario. The AI will generate the rest.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="place"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Place</FormLabel>
                                        <FormControl>
                                            <Input placeholder="e.g., Cafe, Airport, Restaurant" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="situation"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Situation</FormLabel>
                                        <FormControl>
                                            <Input placeholder="e.g., Ordering a coffee, Checking in for a flight" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                             <FormField
                                control={form.control}
                                name="hasInstruction"
                                render={({ field }) => (
                                    <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                                        <FormControl>
                                            <Checkbox
                                                checked={field.value}
                                                onCheckedChange={field.onChange}
                                            />
                                        </FormControl>
                                        <div className="space-y-1 leading-none">
                                            <FormLabel>
                                                Add User Instruction
                                            </FormLabel>
                                            <p className="text-sm text-muted-foreground">
                                                Provide a specific goal or task for the user.
                                            </p>
                                        </div>
                                    </FormItem>
                                )}
                            />

                            {hasInstruction && (
                                <FormField
                                    control={form.control}
                                    name="instruction"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>User Instruction</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="Tell the user what their goal is. e.g., You are at a cafe. Order a drink and a pastry." {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            )}
                            

                            <div className="flex gap-2">
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting ? 'Saving...' : 'Save Scenario'}
                                </Button>
                                <Button type="button" variant="outline" onClick={() => router.push('/manage-learning')} disabled={isSubmitting}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    );
}

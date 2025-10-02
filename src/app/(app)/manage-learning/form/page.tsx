
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter, useSearchParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, addDoc, setDoc, getDoc, doc, serverTimestamp, Timestamp } from 'firebase/firestore';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlaceHolderImages } from '@/lib/placeholder-images';

const scenarioFormSchema = z.object({
  place: z.string().min(1, 'Place is required.'),
  situation: z.string().min(1, 'Situation is required.'),
  instruction: z.string().min(1, 'Instruction is required.'),
  icon: z.string().min(1, 'Icon is required.'),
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
            instruction: '',
            icon: '',
        },
    });
    
    const fetchScenario = useCallback(async (id: string) => {
        try {
            const docRef = doc(db, 'rolePlayingScenarios', id);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                form.reset(data);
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

    const onSubmit = async (data: ScenarioFormValues) => {
        setIsSubmitting(true);
        try {
            const aiResult = await generateScenario({
                place: data.place,
                situation: data.situation,
            });

            const finalData = {
                ...data,
                agentName: aiResult.agentName,
                welcomeMessage: aiResult.welcomeMessage,
                prompt: aiResult.prompt,
                instruction: aiResult.instruction || data.instruction, // Use AI instruction if available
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
                             <FormField
                                control={form.control}
                                name="icon"
                                render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Icon</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                        <SelectValue placeholder="Select an icon for the scenario card" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {PlaceHolderImages.map(image => (
                                            <SelectItem key={image.id} value={image.id}>
                                                {image.description}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />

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

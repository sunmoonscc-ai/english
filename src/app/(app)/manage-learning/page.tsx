
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy, query, serverTimestamp } from 'firebase/firestore';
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
import { Loader2, Trash2, Edit, PlusCircle, ArrowLeft, Wand2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { generateScenario } from '@/ai/flows/generate-scenario-flow';
import { Coffee, Utensils, Plane, ShoppingBag, Map, Bed, Hospital, Briefcase, Smile, Building, HelpCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface Scenario {
  id: string;
  place: string;
  situation: string;
  icon: string;
  agentName: string;
  welcomeMessage: string;
  prompt: string;
  instruction: string;
  createdAt: any;
}

const iconMap: { [key: string]: LucideIcon } = {
  Coffee, Utensils, Plane, ShoppingBag, Map, Bed, Hospital, Briefcase, Smile, Building, HelpCircle
};

const getIconByName = (name: string): LucideIcon => {
    const iconKey = Object.keys(iconMap).find(key => key.toLowerCase() === name.toLowerCase());
    return iconKey ? iconMap[iconKey] : HelpCircle;
}

const scenarioFormSchema = z.object({
  place: z.string().min(1, 'Place is required.'),
  situation: z.string().min(1, 'Situation is required.'),
});

type ScenarioFormValues = z.infer<typeof scenarioFormSchema>;

const ScenarioForm = ({
  scenario,
  onSave,
  onCancel,
  isSaving,
}: {
  scenario?: Scenario | null;
  onSave: (data: ScenarioFormValues, scenarioId?: string) => void;
  onCancel: () => void;
  isSaving: boolean;
}) => {

  const form = useForm<ScenarioFormValues>({
    resolver: zodResolver(scenarioFormSchema),
    defaultValues: scenario
      ? {
          place: scenario.place,
          situation: scenario.situation,
        }
      : {
          place: '',
          situation: '',
        },
  });

  const onSubmit = (data: ScenarioFormValues) => {
    onSave(data, scenario?.id);
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>{scenario ? 'Edit Scenario' : 'Add New Scenario'}</CardTitle>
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
                   <FormDescription>
                    Enter a single word in English that represents the location (e.g., Cafe, Airport). An appropriate icon will be automatically selected.
                  </FormDescription>
                  <FormControl>
                    <Input placeholder="e.g., Cafe" {...field} />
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
                   <FormDescription>
                    Describe the situation for the role-play in a short phrase.
                  </FormDescription>
                  <FormControl>
                    <Input placeholder="e.g., Ordering a coffee" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-2">
              <Button type="submit" disabled={isSaving}>
                {(isSaving) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Wand2 className="mr-2 h-4 w-4" />
                {scenario ? 'Update & Regenerate' : 'Generate & Save'}
              </Button>
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

const ScenarioList = ({ scenarios, setEditingScenario, handleDeleteScenario }: { scenarios: Scenario[], setEditingScenario: (q: Scenario | null) => void, handleDeleteScenario: (id: string) => void }) => {

    return (
        <ul className="space-y-4">
        {scenarios.map((s) => {
            const Icon = getIconByName(s.icon);
            return (
                <li key={s.id} className="rounded-lg border p-4">
                <div className="flex justify-between items-start">
                    <div className="flex items-center gap-4">
                        <Icon className="h-8 w-8 text-primary" />
                        <div className="flex-1">
                            <p className="font-semibold">{s.situation}</p>
                            <p className="text-sm text-muted-foreground mt-1">{s.place}</p>
                        </div>
                    </div>
                    <div className="flex gap-2 ml-4">
                    <Button variant="outline" size="icon" onClick={() => setEditingScenario(s)}>
                        <Edit className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="icon">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                            <AlertDialogDescription>
                            This will permanently delete this scenario. This action cannot be undone.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDeleteScenario(s.id)} className="bg-destructive hover:bg-destructive/90">
                            Delete
                            </AlertDialogAction>
                        </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                    </div>
                </div>
                </li>
            )
        })}
        {scenarios.length === 0 && (
            <p className="text-center text-muted-foreground"><Translatable>No scenarios found. Add one to get started!</Translatable></p>
        )}
        </ul>
    );
};

export default function ManageLearningPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingScenario, setEditingScenario] = useState<Scenario | null | undefined>(undefined); // undefined: list, null: new, Scenario: edit
  const { toast } = useToast();

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';

  const fetchScenarios = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, "rolePlayingScenarios"), orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const fetchedScenarios = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Scenario));
      setScenarios(fetchedScenarios);
    } catch (error) {
      console.error("Error fetching scenarios:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not load scenarios."
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);
  
  useEffect(() => {
    if (!loading && !isAdmin) {
      router.replace('/dashboard');
      return;
    }
    if (isAdmin) {
      fetchScenarios();
    }
  }, [user, loading, router, fetchScenarios, isAdmin]);

  const handleSaveScenario = async (data: ScenarioFormValues, scenarioId?: string) => {
    setIsSaving(true);
    
    try {
        const generatedData = await generateScenario({ place: data.place, situation: data.situation });

        const finalData = {
            ...data,
            ...generatedData,
            icon: data.place, // Use the place as the icon name
        };

      if (scenarioId) {
        const scenarioDocRef = doc(db, "rolePlayingScenarios", scenarioId);
        await updateDoc(scenarioDocRef, finalData);
        toast({ title: "Success", description: "Scenario updated successfully." });
      } else {
        await addDoc(collection(db, "rolePlayingScenarios"), { ...finalData, createdAt: serverTimestamp() });
        toast({ title: "Success", description: "Scenario generated and added successfully." });
      }

      setEditingScenario(undefined);
      fetchScenarios();
    } catch (error) {
      console.error("Error saving scenario:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not save the scenario."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteScenario = async (scenarioId: string) => {
    try {
      await deleteDoc(doc(db, "rolePlayingScenarios", scenarioId));
      toast({ title: "Success", description: "Scenario deleted successfully." });
      fetchScenarios();
    } catch (error) {
      console.error("Error deleting scenario:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not delete the scenario."
      });
    }
  };


  if (loading || !isAdmin) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (editingScenario !== undefined) {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <ScenarioForm
          scenario={editingScenario}
          onSave={handleSaveScenario}
          onCancel={() => setEditingScenario(undefined)}
          isSaving={isSaving}
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle><Translatable>Manage Learning Scenarios</Translatable></CardTitle>
            <CardDescription><Translatable>Add, edit, or delete role-playing scenarios.</Translatable></CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setEditingScenario(null)}>
              <PlusCircle className="mr-2 h-4 w-4" />
              <Translatable>Add Scenario</Translatable>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Loader2 className="mx-auto h-8 w-8 animate-spin" />
          ) : (
            <ScenarioList 
              scenarios={scenarios}
              setEditingScenario={setEditingScenario}
              handleDeleteScenario={handleDeleteScenario}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

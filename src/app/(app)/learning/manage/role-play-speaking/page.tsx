
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, addDoc, setDoc, deleteDoc, doc, orderBy, query } from 'firebase/firestore';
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
  FormDescription as FormDescriptionComponent,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Trash2, Edit, PlusCircle, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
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

export interface Scenario {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  timeLimit?: number;
}

const scenarioFormSchema = z.object({
  title: z.string().min(1, '장소(Title) is required.'),
  description: z.string().optional(),
  icon: z.string().optional(),
  timeLimit: z.coerce.number().int().positive().optional(),
});

type ScenarioFormValues = z.infer<typeof scenarioFormSchema>;

const ScenarioForm = ({
  scenario,
  onSave,
  onCancel,
}: {
  scenario?: Scenario | null;
  onSave: (data: ScenarioFormValues, scenarioId?: string) => Promise<void>;
  onCancel: () => void;
}) => {
  const form = useForm<ScenarioFormValues>({
    resolver: zodResolver(scenarioFormSchema),
    defaultValues: scenario || { title: '', description: '', icon: '', timeLimit: 60 },
  });

  const onSubmit = async (data: ScenarioFormValues) => {
    await onSave(data, scenario?.id);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{scenario ? 'Edit Scenario' : 'Add New Scenario'}</CardTitle>
        <CardDescription>
          {scenario ? 'Edit the details for this role-play scenario.' : 'Create a new scenario for users to practice.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>장소 (Title)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Cafe, Airport, Hospital" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>상황 (Description) (Optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., Practice ordering a coffee and making small talk." {...field} />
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
                  <FormLabel>Icon (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Plane, Hospital" {...field} />
                  </FormControl>
                  <FormDescriptionComponent>
                    Enter a valid Lucide-React icon name.
                  </FormDescriptionComponent>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="timeLimit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Time Limit (seconds) (Optional)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="60" {...field} onChange={e => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
                  </FormControl>
                  <FormDescriptionComponent>
                    The duration of the test in seconds. Defaults to 60 if not set.
                  </FormDescriptionComponent>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex gap-2">
              <Button type="submit">Save Scenario</Button>
              <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

const ScenarioList = ({ scenarios, setEditingScenario, handleDeleteScenario }: { scenarios: Scenario[], setEditingScenario: (q: Scenario | null) => void, handleDeleteScenario: (id: string) => Promise<void> }) => {
  return (
    <ul className="space-y-4">
      {scenarios.map((s) => (
        <li key={s.id} className="rounded-lg border p-4">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <p className="font-semibold">{s.title}</p>
              <p className="text-sm text-muted-foreground mt-1">{s.description || 'No description'}</p>
              {s.icon && <p className="text-xs text-muted-foreground mt-1 font-mono">Icon: {s.icon}</p>}
               {s.timeLimit && <p className="text-xs text-muted-foreground mt-1 font-mono">Time Limit: {s.timeLimit}s</p>}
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
                    <AlertDialogDescription>This will permanently delete this scenario. This action cannot be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => handleDeleteScenario(s.id)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </li>
      ))}
      {scenarios.length === 0 && (
        <p className="text-center text-muted-foreground">No scenarios found. Add one to get started!</p>
      )}
    </ul>
  );
};

export default function ManageRolePlaySpeakingScenariosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [editingScenario, setEditingScenario] = useState<Scenario | null | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const initialized = useRef(false);

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';
  const scenariosCollection = "rolePlaySpeakingScenarios";

  const fetchScenarios = useCallback(async () => {
    if (initialized.current) return;
    initialized.current = true;
    setIsLoading(true);
    try {
      const q = query(collection(db, scenariosCollection), orderBy("title"));
      const querySnapshot = await getDocs(q);
      const fetchedScenarios = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Scenario));
      setScenarios(fetchedScenarios);
    } catch (error) {
      console.error("Error fetching scenarios:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not load scenarios." });
    } finally {
        setIsLoading(false);
    }
  }, [toast]);

  const refreshScenarios = useCallback(async () => {
    setIsLoading(true);
     try {
      const q = query(collection(db, scenariosCollection), orderBy("title"));
      const querySnapshot = await getDocs(q);
      const fetchedScenarios = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Scenario));
      setScenarios(fetchedScenarios);
    } catch (error) {
      console.error("Error fetching scenarios:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not load scenarios." });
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
  }, [user, loading, isAdmin, router, fetchScenarios]);

  const handleSaveScenario = async (data: ScenarioFormValues, scenarioId?: string) => {
    const saveData = { ...data };
    if (!saveData.timeLimit) {
      saveData.timeLimit = 60;
    }
    try {
      if (scenarioId) {
        await setDoc(doc(db, scenariosCollection, scenarioId), saveData, { merge: true });
        toast({ title: "Success", description: "Scenario updated successfully." });
      } else {
        await addDoc(collection(db, scenariosCollection), saveData);
        toast({ title: "Success", description: "Scenario added successfully." });
      }
      setEditingScenario(undefined);
      await refreshScenarios();
    } catch (error) {
      console.error("Error saving scenario:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not save the scenario." });
    }
  };

  const handleDeleteScenario = async (scenarioId: string) => {
    try {
      await deleteDoc(doc(db, scenariosCollection, scenarioId));
      toast({ title: "Success", description: "Scenario deleted successfully." });
      setScenarios(prev => prev.filter(s => s.id !== scenarioId));
    } catch (error) {
      console.error("Error deleting scenario:", error);
      toast({ variant: "destructive", title: "Error", description: "Could not delete the scenario." });
    }
  };

  if (loading || !isAdmin) {
    return null;
  }

  if (editingScenario !== undefined) {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <ScenarioForm
          scenario={editingScenario}
          onSave={handleSaveScenario}
          onCancel={() => setEditingScenario(undefined)}
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle>Manage Role-Play (Speaking) Scenarios</CardTitle>
            <CardDescription>Add, edit, or delete scenarios for speaking role-play activities.</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => router.push('/learning/manage')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Categories
            </Button>
            <Button onClick={() => setEditingScenario(null)}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add Scenario
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center text-muted-foreground">Loading scenarios...</p>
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

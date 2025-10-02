
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, deleteDoc, doc, orderBy, query } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import type { Scenario } from '../learning/page';

const ScenarioList = ({ scenarios, setEditingScenario, handleDeleteScenario }: { scenarios: Scenario[], setEditingScenario: (q: Scenario | null) => void, handleDeleteScenario: (id: string) => Promise<void> }) => {
    const router = useRouter();
    return (
        <ul className="space-y-4">
        {scenarios.map((s) => (
            <li key={s.id} className="rounded-lg border p-4">
            <div className="flex justify-between items-start">
                <div className="flex-1">
                    <p className="font-semibold">{s.place}: {s.situation}</p>
                    <p className="text-sm text-muted-foreground mt-1">{s.instruction}</p>
                </div>
                <div className="flex gap-2 ml-4">
                <Button variant="outline" size="icon" onClick={() => router.push(`/manage-learning/form?id=${s.id}`)}>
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
        ))}
        {scenarios.length === 0 && (
            <p className="text-center text-muted-foreground">No scenarios found. Add one to get started!</p>
        )}
        </ul>
    );
};

export default function ManageLearningPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const { toast } = useToast();

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';
  const scenariosCollection = "rolePlayingScenarios";

  const fetchScenarios = useCallback(async () => {
    try {
      const q = query(collection(db, scenariosCollection), orderBy("createdAt", "desc"));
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
  }, [user, loading, router, isAdmin, fetchScenarios]);

  const handleDeleteScenario = async (scenarioId: string) => {
    try {
      await deleteDoc(doc(db, scenariosCollection, scenarioId));
      toast({ title: "Success", description: "Scenario deleted successfully." });
      setScenarios(prev => prev.filter(q => q.id !== scenarioId));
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
    return null;
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle>Manage Learning Scenarios</CardTitle>
            <CardDescription>Add, edit, or delete role-playing scenarios.</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => router.push('/learning')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Learning
            </Button>
            <Button onClick={() => router.push('/manage-learning/form')}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add Scenario
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {scenarios.length === 0 ? (
            <p className="text-center text-muted-foreground p-8">No scenarios found. Add one to get started!</p>
          ) : (
            <ScenarioList 
              scenarios={scenarios}
              setEditingScenario={() => {}}
              handleDeleteScenario={handleDeleteScenario}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

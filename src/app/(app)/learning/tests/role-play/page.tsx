
"use client";

import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
    Coffee, 
    Loader2, 
    Plane, 
    Hospital, 
    Hotel,
    ShoppingCart,
    Utensils,
    Library,
    Briefcase,
    Trees,
    Banknote,
    MessageCircle,
    Fish
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import type { Scenario } from '@/app/(app)/learning/manage/role-play/page';
import { Button } from "@/components/ui/button";

const ICONS: Record<string, LucideIcon> = {
    'Cafe': Coffee,
    'Coffee': Coffee,
    'Airport': Plane,
    'Plane': Plane,
    'Hospital': Hospital,
    'Hotel': Hotel,
    'Restaurant': Utensils,
    'Utensils': Utensils,
    'Shopping': ShoppingCart,
    'ShoppingCart': ShoppingCart,
    'Library': Library,
    'Office': Briefcase,
    'Briefcase': Briefcase,
    'Park': Trees,
    'Trees': Trees,
    'Bank': Banknote,
    'Banknote': Banknote,
    'Diving': Fish,
    'Default': MessageCircle,
}

export default function RolePlayScenariosPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const initialized = useRef(false);

  useEffect(() => {
    const fetchScenarios = async () => {
      if (initialized.current) return;
      initialized.current = true;
      setIsLoading(true);
      try {
        const q = query(collection(db, "rolePlayScenarios"), orderBy("title"));
        const querySnapshot = await getDocs(q);
        const fetchedScenarios = querySnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            title: data.title,
            description: data.description || `Practice a conversation in a ${data.title} setting.`,
            icon: data.icon,
            timeLimit: data.timeLimit || 30, // Default to 30
          } as Scenario;
        });
        setScenarios(fetchedScenarios);
      } catch (error) {
        console.error("Error fetching role-play scenarios:", error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchScenarios();
  }, []);

  const handleCardClick = (scenario: Scenario, type: 'writing' | 'speaking') => {
    if (!user) return;
    const path = type === 'writing' ? '/learning/tests/role-play/writing' : '/learning/tests/role-play/speaking';
    router.push(`${path}?scenario=${encodeURIComponent(JSON.stringify(scenario))}`);
  };

  if (isLoading) {
      return (
          <div className="container mx-auto p-4 md:p-8 flex justify-center">
              <Loader2 className="h-8 w-8 animate-spin" />
          </div>
      )
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Role-Play Scenarios</h1>
        <p className="text-muted-foreground">
          Choose a scenario to practice your English conversation skills.
        </p>
      </div>
       {scenarios.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
            {scenarios.map((scenario) => {
              const Icon = ICONS[scenario.icon || ''] || ICONS[scenario.title] || ICONS.Default;

              return (
                <Card
                  key={scenario.id}
                  className={cn(
                    "h-full overflow-hidden transition-shadow duration-300 flex flex-col relative",
                    "hover:shadow-xl"
                  )}
                >
                  <CardHeader className="relative h-28 w-full p-0 bg-secondary flex items-center justify-center">
                    <Icon className={"h-8 w-8 text-primary"} />
                  </CardHeader>
                  <CardContent className="pt-4 flex-grow flex flex-col">
                    <CardTitle className="text-lg">
                      {scenario.title}
                    </CardTitle>
                    <CardDescription className="mt-1 text-xs text-muted-foreground flex-grow">
                      {scenario.description}
                    </CardDescription>
                    <div className="flex gap-2 mt-4">
                         <Button className="w-full" onClick={() => handleCardClick(scenario, 'writing')}>Writing</Button>
                         <Button className="w-full" onClick={() => handleCardClick(scenario, 'speaking')}>Speaking</Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
             <div className="mt-6">
                <Card>
                    <CardContent className="pt-6 text-center">
                        <p className="text-muted-foreground">No role-play scenarios found. An administrator can add some in the 'Manage Learning' section.</p>
                    </CardContent>
                </Card>
            </div>
        )}
    </div>
  );
}

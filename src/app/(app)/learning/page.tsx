
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";
import { Badge } from "@/components/ui/badge";
import { Coffee, Utensils, Plane, ShoppingBag, Map, Bed, Hospital, Briefcase, Smile, Building, HelpCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { db } from "@/lib/firebase";
import { collection, query, orderBy, getDocs } from "firebase/firestore";
import { Loader2 } from "lucide-react";

export interface Scenario {
  id: string;
  place: string;
  situation: string;
  icon: string;
  agentName: string;
  welcomeMessage: string;
  prompt: string;
  instruction: string;
}

const iconMap: { [key: string]: LucideIcon } = {
  Coffee, Utensils, Plane, ShoppingBag, Map, Bed, Hospital, Briefcase, Smile, Building, HelpCircle
};

const getIconByName = (name: string): LucideIcon => {
    const iconKey = Object.keys(iconMap).find(key => key.toLowerCase() === name.toLowerCase());
    return iconKey ? iconMap[iconKey] : HelpCircle;
}


export default function LearningPage() {
    const [scenarios, setScenarios] = useState<Scenario[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchScenarios = async () => {
            setIsLoading(true);
            try {
                const q = query(collection(db, "rolePlayingScenarios"), orderBy("createdAt", "asc"));
                const querySnapshot = await getDocs(q);
                const fetchedScenarios = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Scenario));
                setScenarios(fetchedScenarios);
            } catch (error) {
                console.error("Error fetching scenarios:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchScenarios();
    }, []);

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Role-Playing Scenarios</Translatable></h1>
        <p className="text-muted-foreground">
          <Translatable>
            Choose a situation to practice your English conversation skills through free talking.
          </Translatable>
        </p>
      </div>
      {scenarios.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
            {scenarios.map((scenario) => {
            const Icon = getIconByName(scenario.icon);
            return (
                <Link href={`/learning/${scenario.id}`} key={scenario.id}>
                    <Card 
                    className="h-full overflow-hidden transition-shadow duration-300 flex flex-col hover:shadow-xl"
                    >
                    <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                        <Icon className="h-16 w-16 text-primary" />
                    </CardHeader>
                    <CardContent className="pt-6 flex-grow">
                        <Badge variant="outline" className="mb-2"><Translatable>{scenario.place}</Translatable></Badge>
                        <CardTitle className="text-xl">
                            <Translatable>{scenario.situation}</Translatable>
                        </CardTitle>
                        <CardDescription className="mt-2 text-muted-foreground">
                            <Translatable>{scenario.instruction}</Translatable>
                        </CardDescription>
                    </CardContent>
                    </Card>
                </Link>
            );
            })}
        </div>
      ) : (
        <div className="mt-8 text-center text-muted-foreground">
            <p><Translatable>No scenarios available. Please check back later.</Translatable></p>
        </div>
      )}
    </div>
  );
}

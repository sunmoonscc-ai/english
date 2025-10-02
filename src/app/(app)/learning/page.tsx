
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlaceHolderImages, ImagePlaceholder } from '@/lib/placeholder-images';
import { Utensils, Plane, ShoppingCart, Map, Hotel, Stethoscope, Building, Music } from 'lucide-react';
import Image from 'next/image';

export interface Scenario {
  id: string;
  place: string;
  situation: string;
  instruction: string;
  agentName: string;
  welcomeMessage: string;
  prompt: string;
  icon: string;
  createdAt: any;
}

const iconComponents: { [key: string]: React.ElementType } = {
  cafe: Utensils,
  restaurant: Utensils,
  airport: Plane,
  shopping: ShoppingCart,
  directions: Map,
  hotel: Hotel,
  hospital: Stethoscope,
  office: Building,
  hobbies: Music,
};

export default function LearningPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [scenarios, setScenarios] = useState<Scenario[]>([]);

    const fetchScenarios = useCallback(async () => {
        try {
            const q = query(collection(db, "rolePlayingScenarios"), orderBy("createdAt", "desc"));
            const querySnapshot = await getDocs(q);
            const fetchedScenarios = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Scenario));
            setScenarios(fetchedScenarios);
        } catch (error) {
            console.error("Error fetching scenarios:", error);
        }
    }, []);

    useEffect(() => {
        fetchScenarios();
    }, [fetchScenarios]);
    
    const getImageForScenario = (scenario: Scenario): ImagePlaceholder | undefined => {
        return PlaceHolderImages.find(img => img.id === scenario.icon);
    }
    
    const IconComponent = ({ iconName }: { iconName: string }) => {
        const Icon = iconComponents[iconName] || Utensils;
        return <Icon className="h-10 w-10 text-primary mb-4" />;
    };


    return (
        <div className="container mx-auto p-4 md:p-8">
            <div className="space-y-4 mb-8">
                <h1 className="text-3xl font-bold tracking-tight">Learning Scenarios</h1>
                <p className="text-muted-foreground">
                    Choose a scenario to practice your English conversation skills.
                </p>
            </div>
            
            {scenarios.length === 0 ? (
                <Card className="w-full max-w-md mx-auto">
                    <CardHeader>
                        <CardTitle className="text-center text-2xl font-bold">
                            Coming Soon
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                    <p className="text-center text-muted-foreground">
                        We are preparing learning content. Please check back later.
                    </p>
                    </CardContent>
                </Card>
            ) : (
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {scenarios.map(scenario => {
                        const image = getImageForScenario(scenario);
                        return (
                             <Card key={scenario.id} className="flex flex-col overflow-hidden">
                                {image && (
                                    <div className="relative h-48 w-full">
                                        <Image
                                            src={image.imageUrl}
                                            alt={image.description}
                                            fill
                                            style={{ objectFit: 'cover' }}
                                            data-ai-hint={image.imageHint}
                                        />
                                    </div>
                                )}
                                <CardHeader>
                                    <IconComponent iconName={scenario.icon} />
                                    <CardTitle>{scenario.situation}</CardTitle>
                                    <CardDescription>in a {scenario.place}</CardDescription>
                                </CardHeader>
                                <CardContent className="flex-grow">
                                    <p className="text-sm text-muted-foreground">{scenario.instruction}</p>
                                </CardContent>
                                <CardFooter>
                                    <Button className="w-full" onClick={() => router.push(`/learning/${scenario.id}`)}>
                                        Start Conversation
                                    </Button>
                                </CardFooter>
                            </Card>
                        )
                    })}
                </div>
            )}
        </div>
    );
}

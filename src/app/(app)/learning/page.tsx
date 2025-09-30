
"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";
import { Badge } from "@/components/ui/badge";
import { Coffee, Utensils, Plane, ShoppingBag, Map, Bed, Hospital, Briefcase, Smile } from "lucide-react";

const scenarios = [
  {
    id: 1,
    title: "Ordering at a Cafe",
    description: "Practice ordering drinks, asking for Wi-Fi, and small talk.",
    icon: Coffee
  },
  {
    id: 2,
    title: "Dining at a Restaurant",
    description: "Order food, ask for recommendations, and handle issues with your order.",
    icon: Utensils
  },
  {
    id: 3,
    title: "At the Airport",
    description: "Practice check-in, going through security, and asking about your flight.",
    icon: Plane
  },
  {
    id: 4,
    title: "Shopping",
    description: "Find items, ask for sizes/colors, bargain, and handle returns.",
    icon: ShoppingBag
  },
  {
    id: 5,
    title: "Asking for Directions",
    description: "Learn to ask for and give directions to a destination.",
    icon: Map
  },
  {
    id: 6,
    title: "At a Hotel",
    description: "Practice checking in, ordering room service, and checking out.",
    icon: Bed
  },
  {
    id: 7,
    title: "Visiting a Hospital/Pharmacy",
    description: "Explain symptoms, understand a doctor's questions, and get a prescription.",
    icon: Hospital
  },
  {
    id: 8,
    title: "Conversations with Coworkers",
    description: "Discuss work, schedule meetings, and make small talk with colleagues.",
    icon: Briefcase
  },
  {
    id: 9,
    title: "Sharing Hobbies and Interests",
    description: "Talk about your favorite movies, music, sports, and find common interests.",
    icon: Smile
  },
];

export default function LearningPage() {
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
        {scenarios.map((scenario) => {
          const Icon = scenario.icon;
          return (
          <Link href={`/learning/${scenario.id}`} key={scenario.id}>
            <Card className="h-full overflow-hidden transition-shadow duration-300 hover:shadow-xl flex flex-col">
              <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                <Icon className="h-16 w-16 text-primary" />
              </CardHeader>
              <CardContent className="pt-6 flex-grow">
                  <Badge variant="outline" className="mb-2"><Translatable>Scenario</Translatable> {scenario.id}</Badge>
                  <CardTitle className="text-xl">
                    <Translatable>{scenario.title}</Translatable>
                  </CardTitle>
                  <CardDescription className="mt-2 text-muted-foreground">
                    <Translatable>{scenario.description}</Translatable>
                  </CardDescription>
              </CardContent>
            </Card>
          </Link>
        )})}
      </div>
    </div>
  );
}

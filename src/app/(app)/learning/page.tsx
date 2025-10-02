
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Utensils, Plane } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export interface Scenario {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  href: string;
  disabled: boolean;
  agentName: string;
  welcomeMessage: string;
  prompt: string;
  instruction: string;
}

const scenarios: Scenario[] = [
  {
    id: "cafe",
    title: "Ordering at a Cafe",
    description: "Practice ordering coffee and pastries.",
    icon: Utensils,
    href: "/learning/cafe",
    disabled: false,
    agentName: "Barista",
    welcomeMessage: "Hi there, welcome to our cafe! What can I get for you today?",
    prompt: "You are a friendly and patient barista at a cozy cafe. Your goal is to help the user practice ordering drinks and food. Be helpful and ask clarifying questions if the order is unclear.",
    instruction: "You are at a cafe. Order a drink and a pastry.",
  },
  {
    id: "airport",
    title: "Checking in at the Airport",
    description: "Practice checking in for a flight and asking for information.",
    icon: Plane,
    href: "/learning/airport",
    disabled: false,
    agentName: "Airline Staff",
    welcomeMessage: "Hello, welcome to our airline. Are you checking in for a flight today?",
    prompt: "You are a helpful airline check-in agent. Your primary goal is to assist the user with their check-in process. Ask for their destination, check their passport, and ask about their baggage. Be polite and provide clear information.",
    instruction: "You are at the airport. Check in for your flight to London and ask about the boarding time.",
  },
  {
    id: "restaurant",
    title: "Dining at a Restaurant",
    description: "Practice making a reservation and ordering a meal.",
    icon: Utensils,
    href: "/learning/restaurant",
    disabled: false,
    agentName: "Waiter",
    welcomeMessage: "Good evening, welcome to our restaurant! Do you have a reservation?",
    prompt: "You are a professional and friendly waiter at a mid-range restaurant. Your job is to take the user's order, suggest specials, and answer questions about the menu. The user might want to make a reservation first.",
    instruction: "You want to have dinner. First, make a reservation for two, and then order a main course and a drink.",
  },
];


export default function LearningPage() {
    const router = useRouter();

    const handleCardClick = (scenario: Scenario) => {
        if (scenario.disabled) return;
        router.push(scenario.href);
    };

    return (
        <div className="container mx-auto p-4 md:p-8">
            <div className="space-y-4 mb-8">
                <h1 className="text-3xl font-bold tracking-tight">Learning Scenarios</h1>
                <p className="text-muted-foreground">
                    Choose a scenario to practice your English conversation skills.
                </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {scenarios.map(scenario => {
                    const Icon = scenario.icon;
                    const isClickable = !scenario.disabled;
                    return (
                        <Card
                            key={scenario.id}
                            className={cn(
                                "h-full overflow-hidden transition-shadow duration-300 flex flex-col relative",
                                !isClickable
                                ? "bg-muted/50 cursor-not-allowed"
                                : "hover:shadow-xl cursor-pointer"
                            )}
                            onClick={isClickable ? () => handleCardClick(scenario) : undefined}
                            aria-disabled={!isClickable}
                        >
                             <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                                <Icon className={cn("h-16 w-16", !isClickable ? "text-muted-foreground" : "text-primary")} />
                            </CardHeader>
                            <CardContent className="pt-6 flex-grow">
                                <CardTitle className="text-xl">
                                    {scenario.title}
                                </CardTitle>
                                <CardDescription className="mt-2 text-muted-foreground">
                                    {scenario.description}
                                </CardDescription>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}

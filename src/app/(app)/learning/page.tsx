
"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";
import { Badge } from "@/components/ui/badge";
import { Coffee, Utensils, Plane, ShoppingBag, Map, Bed, Hospital, Briefcase, Smile } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Scenario {
  id: number;
  title: string;
  description: string;
  icon: LucideIcon;
  agentName: string;
  welcomeMessage: string;
  prompt: string;
  instruction: string;
  disabled: boolean;
}

export const scenarios: Scenario[] = [
  {
    id: 1,
    title: "Ordering at a Cafe",
    description: "Practice ordering drinks, asking for Wi-Fi, and small talk.",
    icon: Coffee,
    agentName: "Barista",
    welcomeMessage: "Welcome to our cafe! What can I get for you today?",
    prompt: "You are a friendly and patient barista at a cafe. Your goal is to help the user practice ordering drinks and making small talk. Be helpful and ask clarifying questions if their order is unclear.",
    instruction: "You are now at a cafe and about to order. Talk to the barista to order your drink.",
    disabled: false,
  },
  {
    id: 2,
    title: "Dining at a Restaurant",
    description: "Order food, ask for recommendations, and handle issues with your order.",
    icon: Utensils,
    agentName: "Waiter",
    welcomeMessage: "Good evening! Welcome to our restaurant. Here is the menu. Can I start you off with something to drink?",
    prompt: "You are a professional and helpful waiter at a restaurant. Guide the user through the menu, take their order, and respond to any questions or issues they might have, such as an incorrect order.",
    instruction: "You are at a restaurant. A waiter has just approached your table. Order your meal.",
    disabled: true,
  },
  {
    id: 3,
    title: "At the Airport",
    description: "Practice check-in, going through security, and asking about your flight.",
    icon: Plane,
    agentName: "Airline Staff",
    welcomeMessage: "Hello! Welcome to International Airlines. Are you checking in for a flight today?",
    prompt: "You are an airline check-in agent. Your role is to assist the user with checking in for their flight, asking for their passport and destination, and answering questions about baggage and boarding.",
    instruction: "You are at the airport check-in counter. Talk to the airline staff to check in for your flight.",
    disabled: true,
  },
  {
    id: 4,
    title: "Shopping",
    description: "Find items, ask for sizes/colors, bargain, and handle returns.",
    icon: ShoppingBag,
    agentName: "Shop Assistant",
    welcomeMessage: "Hi there! Welcome to our store. Let me know if you need any help finding something.",
    prompt: "You are a helpful shop assistant in a clothing store. Help the user find items, answer questions about sizes and colors, and explain the store's return policy if asked.",
    instruction: "You are in a clothing store. A shop assistant is available to help you. Find and purchase an item.",
    disabled: true,
  },
  {
    id: 5,
    title: "Asking for Directions",
    description: "Learn to ask for and give directions to a destination.",
    icon: Map,
    agentName: "Local",
    welcomeMessage: "Excuse me, I seem to be a bit lost. Can you help me?",
    prompt: "You are a local resident of a city, and the user is a tourist asking you for directions. You will start the conversation by asking for help. Then, respond to the user's request for directions with clear and simple instructions. The user is trying to get to the 'Grand Museum'.",
    instruction: "You are lost in a city. Ask a local for directions to the 'Grand Museum'.",
    disabled: true,
  },
  {
    id: 6,
    title: "At a Hotel",
    description: "Practice checking in, ordering room service, and checking out.",
    icon: Bed,
    agentName: "Hotel Receptionist",
    welcomeMessage: "Welcome to The Grand Hotel. How may I help you today?",
    prompt: "You are a hotel receptionist. Your job is to assist the user with checking in, checking out, ordering room service, or answering any questions about hotel amenities.",
    instruction: "You have just arrived at your hotel. Go to the reception desk to check in.",
    disabled: true,
  },
  {
    id: 7,
    title: "Visiting a Hospital/Pharmacy",
    description: "Explain symptoms, understand a doctor's questions, and get a prescription.",
    icon: Hospital,
    agentName: "Doctor",
    welcomeMessage: "Good morning. Please have a seat. What seems to be the problem today?",
    prompt: "You are a caring and attentive doctor. Listen to the user's symptoms, ask follow-up questions to understand their condition, and provide simple medical advice. Avoid overly technical jargon.",
    instruction: "You are at a doctor's office. Explain your symptoms to the doctor.",
    disabled: true,
  },
  {
    id: 8,
    title: "Conversations with Coworkers",
    description: "Discuss work, schedule meetings, and make small talk with colleagues.",
    icon: Briefcase,
    agentName: "Coworker",
    welcomeMessage: "Hey, got a minute? I wanted to ask you about the new project.",
    prompt: "You are a friendly coworker. Your goal is to make small talk, discuss ongoing projects, and perhaps schedule a meeting with the user. Keep the conversation professional but friendly.",
    instruction: "You are at the office. Start a conversation with your coworker about a new project.",
    disabled: true,
  },
  {
    id: 9,
    title: "Sharing Hobbies and Interests",
    description: "Talk about your favorite movies, music, sports, and find common interests.",
    icon: Smile,
    agentName: "New Friend",
    welcomeMessage: "So, what do you like to do for fun in your free time?",
    prompt: "You are a new friend trying to get to know the user better. Ask them about their hobbies and interests, share some of your own (e.g., you like hiking and watching movies), and try to find common ground.",
    instruction: "You are meeting a new friend. Talk about your hobbies and interests to get to know each other.",
    disabled: true,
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
          const CardComponent = (
            <Card 
              className={cn(
                  "h-full overflow-hidden transition-shadow duration-300 flex flex-col",
                  scenario.disabled 
                  ? "bg-muted/50 cursor-not-allowed" 
                  : "hover:shadow-xl"
              )}
            >
              <CardHeader className="relative h-40 w-full p-0 bg-secondary flex items-center justify-center">
                 <Icon className={cn("h-16 w-16", scenario.disabled ? "text-muted-foreground" : "text-primary")} />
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
          );
          
          if (scenario.disabled) {
            return (
              <div key={scenario.id} aria-disabled="true">
                {CardComponent}
              </div>
            );
          }

          return (
            <Link href={`/learning/${scenario.id}`} key={scenario.id}>
              {CardComponent}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Translatable } from "@/components/translatable";

const learningHistory = [
  { id: 1, date: "2024-10-31", activity: "Completed 'Greetings' lesson" },
  { id: 2, date: "2024-10-30", activity: "Practiced 'Basic Phrases' flashcards" },
  { id: 3, date: "2024-10-28", activity: "Took a quiz on 'Numbers and Colors'" },
  { id: 4, date: "2024-10-25", activity: "Completed 'Introduction to Alphabets' lesson" },
];


export default function LearningHistoryPage() {
  return (
    <div className="container mx-auto p-4 md:p-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight"><Translatable>Learning History</Translatable></h1>
        <Card>
          <CardHeader>
            <CardTitle><Translatable>My Activities</Translatable></CardTitle>
             <CardDescription>
              <Translatable>
                Here is a list of your recent learning activities.
              </Translatable>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {learningHistory.map((item) => (
                <li key={item.id} className="p-4 rounded-lg border">
                  <p className="font-semibold">{item.date}</p>
                  <p className="text-muted-foreground"><Translatable>{item.activity}</Translatable></p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

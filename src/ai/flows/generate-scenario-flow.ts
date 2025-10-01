
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating the full details of a role-playing scenario
 * based on a simple place and situation.
 *
 * - generateScenario - A function that takes a place and situation and returns a full Scenario object.
 * - GenerateScenarioInput - The input type for the generateScenario function.
 * - GenerateScenarioOutput - The return type for the generateScenario function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const GenerateScenarioInputSchema = z.object({
  place: z.string().describe('The location of the scenario (e.g., Cafe, Airport).'),
  situation: z.string().describe('A brief description of what the user should do (e.g., Ordering a coffee, Checking in for a flight).'),
});
export type GenerateScenarioInput = z.infer<typeof GenerateScenarioInputSchema>;

const GenerateScenarioOutputSchema = z.object({
  agentName: z.string().describe("The name of the AI's character (e.g., Barista, Waiter, Airline Staff)."),
  welcomeMessage: z.string().describe("The first message the AI agent will say to start the conversation."),
  prompt: z.string().describe("A detailed prompt for the AI model defining its persona, the context, its goal, and constraints. This prompt guides all subsequent AI responses in the conversation."),
  instruction: z.string().describe("A short, user-facing instruction explaining what they need to do in the scenario."),
});
export type GenerateScenarioOutput = z.infer<typeof GenerateScenarioOutputSchema>;

export async function generateScenario(
  input: GenerateScenarioInput
): Promise<GenerateScenarioOutput> {
  return generateScenarioFlow(input);
}

const generateScenarioPrompt = ai.definePrompt({
  name: 'generateScenarioPrompt',
  input: {schema: GenerateScenarioInputSchema},
  output: {schema: GenerateScenarioOutputSchema},
  prompt: `You are an expert curriculum designer for an English learning platform.
Your task is to create a detailed role-playing scenario based on a given place and situation.
The scenario must be engaging and suitable for an English language learner.

The scenario takes place at: {{{place}}}
The user's task is: {{{situation}}}

Based on this, generate the following fields:

1.  **agentName**: The name of the AI's character. This should be a common job title or role associated with the place. (e.g., if place is "Cafe", agentName could be "Barista").
2.  **welcomeMessage**: The first sentence the AI agent will say to the user to start the conversation naturally.
3.  **instruction**: A short, clear instruction for the user, telling them what their goal is in this scenario. (e.g., "You are at a cafe. Talk to the barista to order your drink.").
4.  **prompt**: This is the most important part. Create a detailed system prompt for the AI agent. It must clearly define:
    *   Its persona (e.g., "You are a friendly and patient barista...").
    *   The context of the situation.
    *   Its primary goal (e.g., "...to help the user practice ordering...").
    *   Any specific constraints or behaviors (e.g., "Be helpful and ask clarifying questions if the order is unclear.").

Your entire response MUST be in the JSON format defined by the output schema, and all generated text must be in ENGLISH.
`,
});

const generateScenarioFlow = ai.defineFlow(
  {
    name: 'generateScenarioFlow',
    inputSchema: GenerateScenarioInputSchema,
    outputSchema: GenerateScenarioOutputSchema,
  },
  async (input) => {
    const { output } = await generateScenarioPrompt(input);
    if (!output) {
      throw new Error("AI failed to generate a scenario. The prompt output was null.");
    }
    return output;
  }
);

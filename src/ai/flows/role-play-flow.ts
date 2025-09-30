'use server';

/**
 * @fileOverview This file defines a Genkit flow for continuing a role-playing conversation.
 *
 * - continueConversation - A function that takes the scenario and history, and returns the AI's next response.
 * - RolePlayInput - The input type for the continueConversation function.
 * - RolePlayOutput - The return type for the continueConversation function.
 */

import {ai} from '@/ai/genkit';
import {Message} from 'genkit';
import {z} from 'zod';

const MessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(),
});

const RolePlayInputSchema = z.object({
  scenarioPrompt: z.string().describe("The initial prompt defining the AI's role and the situation."),
  history: z.array(MessageSchema).describe("The conversation history between the user and the model."),
});
export type RolePlayInput = z.infer<typeof RolePlayInputSchema>;

const RolePlayOutputSchema = z.object({
  response: z.string().describe("The AI's next response in the conversation."),
});
export type RolePlayOutput = z.infer<typeof RolePlayOutputSchema>;

export async function continueConversation(
  input: RolePlayInput
): Promise<RolePlayOutput> {
  return rolePlayFlow(input);
}

const rolePlayFlow = ai.defineFlow(
  {
    name: 'rolePlayFlow',
    inputSchema: RolePlayInputSchema,
    outputSchema: RolePlayOutputSchema,
  },
  async ({ scenarioPrompt, history }) => {
    
    // Convert the history to the format Genkit expects
    const genkitHistory: Message[] = history.map(msg => ({
        role: msg.role,
        content: [{ text: msg.content }],
    }));

    // The system prompt sets the context and rules for the AI
    const systemInstruction = `${scenarioPrompt}

IMPORTANT INSTRUCTIONS:
- You must stay in character as defined in the prompt.
- Your responses should be concise and natural, typically 1-3 sentences.
- Your goal is to continue the conversation based on the user's last message.
- Do not break character or add any commentary outside of the role-play.`;

    try {
      // Generate the next message in the conversation
      const { output } = await ai.generate({
        model: 'googleai/gemini-pro',
        system: systemInstruction,
        history: genkitHistory,
        config: {
          temperature: 0.9,
          maxOutputTokens: 150,
        }
      });

      const response = output?.text?.trim();
      
      // If the model returns an empty response, use a fallback.
      if (!response) {
        console.error('Empty response from AI model. History:', JSON.stringify(genkitHistory));
        return { response: "I apologize, but I need a moment to think. Could you try again?" };
      }

      return { response };
    } catch (error) {
      console.error('Error in rolePlayFlow:', error);
      // Provide a generic error message to the user
      return { response: "I'm having trouble responding right now. Please try again." };
    }
  }
);

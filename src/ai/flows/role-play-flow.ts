
'use server';
/**
 * @fileOverview This file defines a Genkit flow for continuing a role-playing conversation.
 *
 * - continueConversation - A function that takes the scenario and history, and returns the AI's next response.
 * - RolePlayInput - The input type for the continueConversation function.
 * - RolePlayOutput - The return type for the continueConversation function.
 */
import { ai } from '@/ai/genkit';
import { Message } from 'genkit';
import { z } from 'zod';

// This defines the structure for a single message in the history.
const HistoryMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(), // Changed from array to string to match front-end
});

const RolePlayInputSchema = z.object({
  scenarioPrompt: z.string().describe("The initial prompt defining the AI's role and the situation."),
  history: z.array(HistoryMessageSchema).describe("The conversation history between the user and the model."),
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
    
    // The system prompt sets the character and ground rules for the AI.
    const systemInstruction = `${scenarioPrompt}

IMPORTANT INSTRUCTIONS:
- You must stay in character as defined in the prompt.
- Your responses should be concise and natural, typically 1-3 sentences.
- Your goal is to continue the conversation based on the user's last message.
- Do not break character or add any commentary outside of the role-play.
- Respond in the same language the user is using.`;

    // Validate history to prevent errors with empty or invalid arrays.
    if (!Array.isArray(history)) {
      console.error('Invalid history provided: not an array');
      return { response: "I'm sorry, I can't respond due to an issue with the conversation history." };
    }

    try {
      // Transform the history to the format expected by the generate call.
      const formattedHistory: Message[] = history.map(msg => ({
        role: msg.role,
        content: [{ text: msg.content }],
      }));

      const { text } = await ai.generate({
        model: 'googleai/gemini-1.5-flash',
        system: systemInstruction,
        messages: formattedHistory,
        config: {
          temperature: 0.9,
          maxOutputTokens: 150,
        }
      });
      
      const response = text?.trim();
      
      // If the model returns an empty or whitespace-only response, use a fallback.
      if (!response) {
        console.error('Empty response from AI model. History:', JSON.stringify(history, null, 2));
        return { response: "I'm having a little trouble responding right now. Please try again." };
      }
      
      return { response };

    } catch (error) {
      console.error('Error in rolePlayFlow:', error);
      console.error('Input data:', { 
        scenarioPrompt, 
        historyLength: history.length, 
        lastMessage: history.at(-1) 
      });
      
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
      }
      
      return { response: "I'm sorry, I'm having trouble responding at the moment. Please try again." };
    }
  }
);

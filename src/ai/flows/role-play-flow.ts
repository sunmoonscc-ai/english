
'use server';
/**
 * @fileOverview A Genkit flow for handling role-playing conversations.
 *
 * - continueConversation - Takes conversation history and a scenario, and returns the AI's next response.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { RolePlayInput, RolePlayInputSchema, RolePlayOutput, RolePlayOutputSchema, MessageSchema, conversationHistorySchema } from './types';
import { googleAI } from '@genkit-ai/google-genai';

const systemPrompt = `You are a character in a role-playing scenario. Your designated role and the situation are described in the initial prompt.

CRITICAL INSTRUCTIONS:
- You MUST respond only in ENGLISH.
- You MUST stay in character at all times. Do not break character or mention that you are an AI.
- Keep your responses concise and natural, like a real person would speak. Aim for 1-3 sentences.
- Your goal is to continue the conversation logically and engagingly based on the user's last message and the history of the conversation.
- Do not ask "How can I help you?" or similar meta-questions. Just respond as your character would.
`;


export async function continueConversation(
  input: RolePlayInput
): Promise<RolePlayOutput> {
  return rolePlayFlow(input);
}

const rolePlayPrompt = ai.definePrompt({
    name: 'rolePlayPrompt',
    input: { schema: RolePlayInputSchema },
    output: { format: 'text' },
    system: systemPrompt,
    model: googleAI.model('gemini-1.5-flash-latest'),
    config: {
        temperature: 0.8,
        topP: 0.9,
        topK: 40,
    }
});


const rolePlayFlow = ai.defineFlow(
  {
    name: 'rolePlayFlow',
    inputSchema: RolePlayInputSchema,
    outputSchema: RolePlayOutputSchema,
  },
  async ({ scenarioPrompt, history }) => {
    if (!scenarioPrompt || !history) {
        throw new Error("Invalid input: scenarioPrompt and history are required.");
    }

    const messages = [
        { role: 'user' as const, content: [{ text: `Let's start. Here is the scenario: ${scenarioPrompt}` }] },
        { role: 'model' as const, content: [{ text: "Okay, I'm ready. I will act as the character described." }] },
        ...history.map(h => ({
            role: h.role,
            content: [{ text: h.content }],
        })),
    ];
    
    try {
        const { text } = await rolePlayPrompt({ scenarioPrompt, history });
        const responseText = text.trim();
        if (!responseText) {
             return { response: "I'm sorry, I'm not sure how to respond to that. Could you say something else?" };
        }
        return { response: responseText };

    } catch (error) {
      console.error("Error in rolePlayFlow:", error);
      console.error("Data sent to AI:", { scenarioPrompt, history });
      return { response: "Sorry, I'm having trouble responding right now. Please try again in a moment." };
    }
  }
);

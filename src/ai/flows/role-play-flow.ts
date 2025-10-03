
'use server';
/**
 * @fileOverview RolePlay conversation Genkit flow, redesigned to use definePrompt for stability.
 */
import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { z } from 'zod';
import { Message } from 'genkit/experimental/ai';
import { RolePlayInput, RolePlayInputSchema, RolePlayOutput, RolePlayOutputSchema } from '@/ai/flows/types';

export async function continueConversation(input: RolePlayInput): Promise<RolePlayOutput> {
  return rolePlayFlow(input);
}

const rolePlayPrompt = ai.definePrompt(
  {
    name: 'rolePlayPrompt',
    system: `You are a character in a role-playing scenario.
Your defined role and situation are as follows:
{{{scenarioPrompt}}}

CRITICAL INSTRUCTIONS:
- You MUST stay in character as defined in the prompt above.
- You MUST respond in ENGLISH ONLY.
- Your responses should be concise and natural, typically 1-3 sentences.
- Your goal is to continue the conversation based on the user's last message.
- Do NOT break character or add any commentary outside of the role-play.`,
    model: googleAI.model('gemini-1.5-flash-latest'),
    config: {
      temperature: 0.8,
      maxOutputTokens: 150,
      topP: 0.9,
      topK: 40,
    },
    input: {
      schema: z.object({
        scenarioPrompt: z.string(),
        history: z.array(z.object({
          role: z.enum(['user', 'model']),
          content: z.string(),
        })),
      }),
    },
    output: {
      format: 'text',
    },
  }
);


const rolePlayFlow = ai.defineFlow(
  {
    name: 'rolePlayFlow',
    inputSchema: RolePlayInputSchema,
    outputSchema: RolePlayOutputSchema,
  },
  async ({ scenarioPrompt, history }) => {

    if (!scenarioPrompt || scenarioPrompt.trim().length === 0) {
      console.error('Invalid scenarioPrompt: empty or missing');
      return { response: "I'm sorry, the scenario is not set up correctly." };
    }

    if (!Array.isArray(history)) {
      console.error('Invalid history: not an array');
      return { response: "I'm sorry, there's a problem with the conversation history." };
    }

    // Convert history to the format expected by the model (Message[] from genkit/experimental/ai)
    // The content must be in the format: [{ text: "..." }]
    const messages: Message[] = history.map(h => ({
      role: h.role,
      content: [{ text: h.content }],
    }));

    try {
      // The `definePrompt` helper automatically combines the system prompt, input, and history.
      // We just need to call it with the prompt's specific input and the history.
      const result = await rolePlayPrompt({ scenarioPrompt, history: messages });
      const response = result.trim();

      if (!response || response.length === 0) {
        console.error('Empty response from model.');
        return { response: "I'm sorry, I'm having trouble responding at the moment. Please try again." };
      }
      return { response };
    } catch (error) {
      console.error('Error in rolePlayFlow:', error);
      console.error('Sent to model:', JSON.stringify({ scenarioPrompt, history: messages }, null, 2));
      return { response: "An error occurred while generating a response. Please try again." };
    }
  }
);

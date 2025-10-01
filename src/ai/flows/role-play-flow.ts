
'use server';
/**
 * @fileOverview RolePlay conversation Genkit flow (fixed)
 */
import { ai } from '@/ai/genkit';
import { Message } from 'genkit';
import { z } from 'zod';

// Define schema for a history message
const HistoryMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(),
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

function toChatHistory(
  scenarioPrompt: string,
  history: { role: 'user' | 'model'; content: string }[]
): Message[] {
  // system prompt goes first
  const result: Message[] = [
    {
      role: 'system',
      content: [{ text: scenarioPrompt +
`\n
CRITICAL INSTRUCTIONS:
- You MUST stay in character as defined in the prompt above.
- You MUST respond in ENGLISH ONLY.
- Your responses should be concise and natural, typically 1-3 sentences.
- Your goal is to continue the conversation based on the user's last message.
- Do NOT break character or add any commentary outside of the role-play.` }],
    },
  ];

  for (const h of history) {
    // Map our 'model' role to genkit's 'assistant' role
    const modelRole: 'user' | 'assistant' = h.role === 'user' ? 'user' : 'assistant';
    result.push({
      role: modelRole,
      content: [{ text: h.content }],
    });
  }

  return result;
}

export async function continueConversation(input: RolePlayInput): Promise<RolePlayOutput> {
  return rolePlayFlow(input);
}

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

    const messages = toChatHistory(scenarioPrompt, history);

    try {
      const result = await ai.generate({
        model: 'googleai/gemini-1.5-pro-latest',
        messages,
        config: {
          temperature: 0.7,
          maxOutputTokens: 150,
          topP: 0.9,
          topK: 40,
        },
      });

      const response = result.text?.trim();

      if (!response || response.length === 0) {
        console.error('Empty response from model.');
        return { response: "I'm sorry, I'm having trouble responding at the moment. Please try again." };
      }
      return { response };
    } catch (error) {
      console.error('Error in rolePlayFlow:', error);
      console.error('Sent to model:', JSON.stringify(messages, null, 2));
      return { response: "An error occurred while generating a response. Please try again." };
    }
  }
);

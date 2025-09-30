
'use server';

/**
 * @fileOverview This file defines a Genkit flow for handling role-playing conversations.
 *
 * - continueConversation - A function that continues the conversation based on history.
 * - RolePlayInput - The input type for the continueConversation function.
 * - RolePlayOutput - The return type for the continueConversation function.
 */

import {ai} from '@/ai/genkit';
import {Message} from 'genkit';
import {z} from 'zod';

// Define the schema for a single message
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
    const systemPrompt = `${scenarioPrompt}

You are having a conversation with a user who is learning English. Keep your responses concise and natural. Your response should be as the character you are playing. Do not break character. Do not add any extra commentary. Base your response on the last thing the user said.`;

    if (!history || history.length === 0) {
      throw new Error("Conversation history cannot be empty.");
    }
    
    // Convert the message history to the format Genkit expects
    const genkitHistory: Message[] = history.map(msg => ({
      role: msg.role,
      content: [{ text: msg.content }],
    }));

    const lastUserMessage = genkitHistory.pop();
    if (!lastUserMessage || lastUserMessage.role !== 'user') {
      throw new Error("The last message in the history must be from the user.");
    }
    
    const { output } = await ai.generate({
      prompt: lastUserMessage.content,
      history: [
          {role: 'system', content: [{text: systemPrompt}]},
          ...genkitHistory
      ],
    });

    return { response: output?.text ?? "" };
  }
);

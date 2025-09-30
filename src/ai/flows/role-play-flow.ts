
'use server';

/**
 * @fileOverview This file defines a Genkit flow for handling role-playing conversations.
 *
 * - continueConversation - A function that continues the conversation based on history.
 * - RolePlayInput - The input type for the continueConversation function.
 * - RolePlayOutput - The return type for the continueConversation function.
 */

import {ai} from '@/ai/genkit';
import {Message, Part} from 'genkit';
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

    // Convert the Zod-validated history to the format Genkit expects
    const genkitHistory: Message[] = history.map(msg => ({
      role: msg.role,
      content: [{ text: msg.content }],
    }));

    // The last message from the user is the new prompt
    const lastUserMessage = genkitHistory.pop();
    if (!lastUserMessage || lastUserMessage.role !== 'user') {
      // This should not happen in a normal flow
      return { response: "Could you please say that again?" };
    }
    
    const model = ai.getModel();
    
    const { output } = await ai.generate({
      model,
      prompt: (lastUserMessage.content[0] as Part).text!,
      history: [new Message('system', [{text: systemPrompt}]), ...genkitHistory],
    });

    return { response: output!.text! };
  }
);

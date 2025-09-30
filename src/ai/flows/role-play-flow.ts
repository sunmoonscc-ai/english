
'use server';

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
    const systemMessage: Message = {
        role: 'system',
        content: [{ text: `${scenarioPrompt}

You are having a conversation with a user who is learning English. Keep your responses concise and natural. Your response should be as the character you are playing. Do not break character. Do not add any extra commentary.`}]
    };
    
    // The last message is the new user prompt.
    const userMessage = history[history.length - 1];

    const genkitHistory: Message[] = history.slice(0, -1).map(msg => ({
      role: msg.role,
      content: [{ text: msg.content }],
    }));
    
    const { output } = await ai.generate({
      prompt: userMessage.content,
      history: [
          systemMessage,
          ...genkitHistory
      ],
    });

    return { response: output?.text ?? "" };
  }
);

    
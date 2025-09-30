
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
  role: z.enum(['user', 'model']).optional().describe("The role the AI should play for the next turn."),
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
  async ({ scenarioPrompt, history, role }) => {
    
    const systemMessage: Message = {
        role: 'system',
        content: [{ text: `${scenarioPrompt}

You are having a conversation. Keep your responses concise and natural. Your response should be as the character you are playing. Do not break character. Do not add any extra commentary.`}]
    };
    
    const genkitHistory: Message[] = history.map(msg => ({
      role: msg.role,
      content: [{ text: msg.content }],
    }));
    
    // The prompt for the generate call should be the context, not a new message.
    // The history itself contains the full conversation.
    const { output } = await ai.generate({
      prompt: `Based on the system instructions and the conversation history, generate the next response for the '${role || 'model'}' role.`,
      history: [
          systemMessage,
          ...genkitHistory
      ],
    });

    return { response: output?.text ?? "" };
  }
);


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
  async ({ scenarioPrompt, history }) => {
    
    const systemMessage: Message = {
        role: 'system',
        content: [{ text: `${scenarioPrompt}

You are having a conversation. Keep your responses concise and natural. Your response should be as the character you are playing. Do not break character. Do not add any extra commentary.`}]
    };
    
    const genkitHistory: Message[] = history.map(msg => ({
      role: msg.role,
      content: [{ text: msg.content }],
    }));

    const { output } = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      history: [
          systemMessage,
          ...genkitHistory
      ],
      prompt: "Based on the conversation history, generate the next natural response for your character.",
    });

    return { response: output?.text ?? "Sorry, I had trouble thinking of a response." };
  }
);

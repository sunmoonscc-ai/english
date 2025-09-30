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
    
    const genkitHistory: Message[] = history.map(msg => ({
        role: msg.role,
        content: [{ text: msg.content }],
    }));

    const systemInstruction = `${scenarioPrompt}

IMPORTANT INSTRUCTIONS:
- Stay in character as defined in the prompt.
- Keep your responses concise and natural (usually 1-3 sentences).
- Your goal is to continue the conversation based on the user's last message.
- Do not break character or add any commentary outside of the role-play.`;

    try {
      const { output } = await ai.generate({
        model: 'googleai/gemini-2.0-flash-exp',
        system: systemInstruction,
        history: genkitHistory,
        prompt: "Now, based on the conversation so far, provide your next response as your character.",
        config: {
          temperature: 0.9,
          maxOutputTokens: 150,
        }
      });

      const response = output?.text?.trim();
      
      if (!response) {
        console.error('Empty response from AI model');
        return { response: "I apologize, but I need a moment to think. Could you try again?" };
      }

      return { response };
    } catch (error) {
      console.error('Error in rolePlayFlow:', error);
      return { response: "I'm having trouble responding right now. Please try again." };
    }
  }
);

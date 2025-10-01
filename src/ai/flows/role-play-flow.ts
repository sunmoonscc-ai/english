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

CRITICAL INSTRUCTIONS:
- You MUST stay in character as defined in the prompt above.
- You MUST respond in ENGLISH ONLY.
- Your responses should be concise and natural, typically 1-3 sentences.
- Your goal is to continue the conversation based on the user's last message.
- Do NOT break character or add any commentary outside of the role-play.`;

    // Validate input
    if (!scenarioPrompt || scenarioPrompt.trim().length === 0) {
      console.error('Invalid scenarioPrompt: empty or missing');
      return { response: "시나리오 프롬프트가 제공되지 않았습니다." };
    }

    if (!Array.isArray(history)) {
      console.error('Invalid history provided: not an array');
      return { response: "대화 기록에 문제가 있습니다. 다시 시도해주세요." };
    }

    // Handle empty history case
    if (history.length === 0) {
      console.warn('Empty history provided. Starting new conversation.');
    }

    try {
      // Transform the history to the format expected by the generate call.
      const formattedHistory: Message[] = history.map((msg, index) => {
        if (!msg.content || typeof msg.content !== 'string') {
          console.warn(`Message at index ${index} has invalid content:`, msg);
          return {
            role: msg.role,
            content: [{ text: '' }],
          };
        }
        return {
          role: msg.role,
          content: [{ text: msg.content }],
        };
      });

      // Call the AI model
      const result = await ai.generate({
        model: 'googleai/gemini-1.5-flash',
        system: systemInstruction,
        messages: formattedHistory,
        config: {
          temperature: 0.7,
          maxOutputTokens: 150,
          topP: 0.9,
          topK: 40,
        }
      });
      
      const response = result.text?.trim();
      
      // Validate response
      if (!response || response.length === 0) {
        console.error('Empty response from AI model.');
        console.error('History:', JSON.stringify(history, null, 2));
        console.error('Formatted history:', JSON.stringify(formattedHistory, null, 2));
        return { response: "지금 응답하는 데 문제가 있습니다. 다시 시도해주세요." };
      }
      
      return { response };
      
    } catch (error) {
      // Enhanced error logging
      console.error('Error in rolePlayFlow:', error);
      console.error('Input data:', { 
        scenarioPrompt: scenarioPrompt.substring(0, 100) + '...', 
        historyLength: history.length, 
        lastMessage: history.length > 0 ? history[history.length - 1] : 'No messages',
      });
      
      if (error instanceof Error) {
        console.error('Error name:', error.name);
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
      }
      
      return { response: "응답 생성 중 오류가 발생했습니다. 다시 시도해주세요." };
    }
  }
);

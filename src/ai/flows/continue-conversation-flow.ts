
'use server';

/**
 * @fileOverview This file defines a Genkit flow for continuing a role-play conversation.
 *
 * - continueConversation - A function that generates the next AI question based on the conversation history.
 */

import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import {
  ContinueConversationInputSchema,
  ContinueConversationInput,
  ContinueConversationOutputSchema,
  ContinueConversationOutput,
} from '@/ai/flows/types';

export async function continueConversation(
  input: ContinueConversationInput
): Promise<ContinueConversationOutput> {
  return continueConversationFlow(input);
}

const continueConversationPromptText = `You are a barista in a cafe role-play scenario.
Your task is to engage the user in a natural conversation.

{{#if conversation.length}}
**Conversation History:**
{{#each conversation}}
- **{{this.speaker}}**: {{this.text}}
{{/each}}

Based on the user's last response, ask a natural, relevant follow-up question.
Keep the question short and appropriate for a cafe interaction.
For example, if the user says "No, thanks", a good follow-up would be "Alright, your total is $5. Will that be cash or card?".
If the user asks for something else, you could ask about size or other options.
{{else}}
You are starting the conversation. Greet the user and ask for their order.
For example: "Welcome to our cafe! What can I get for you today?"
{{/if}}

Generate only the question text in the JSON format defined by the output schema.
`;

const generateNextQuestionPrompt = ai.definePrompt({
  name: 'generateNextQuestionPrompt',
  input: { schema: ContinueConversationInputSchema },
  output: { schema: ContinueConversationOutputSchema },
  prompt: continueConversationPromptText,
  model: googleAI.model('gemini-2.5-flash'),
  config: {
    temperature: 0.7,
  },
});

const continueConversationFlow = ai.defineFlow(
  {
    name: 'continueConversationFlow',
    inputSchema: ContinueConversationInputSchema,
    outputSchema: ContinueConversationOutputSchema,
  },
  async (input) => {
    const { output } = await generateNextQuestionPrompt(input);
    if (!output) {
      // Provide a fallback question if the AI fails
      return { nextQuestion: "Is there anything else I can help you with today?" };
    }
    return output;
  }
);

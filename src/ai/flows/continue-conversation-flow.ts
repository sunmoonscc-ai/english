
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

const continueConversationPromptText = `You are role-playing a character in a specific scenario.
Your task is to engage the user in a natural conversation based on the provided context, adjusting your language to the user's proficiency level.

**User's English Level (CEFR):** {{userLevel}}
**Scenario Title:** {{title}}
**Scenario Description:** {{description}}

**IMPORTANT:** You must adjust the complexity of your questions (vocabulary, sentence structure, and length) to match the user's CEFR level.
- For A1/A2 levels, use simple, short sentences and common vocabulary.
- For B1/B2 levels, use more complex sentences and a wider range of vocabulary.
- For C1/C2 levels, use advanced, nuanced language and complex structures as a native speaker would.

{{#if conversation.length}}
**Conversation History:**
{{#each conversation}}
- **{{this.speaker}}**: {{this.text}}
{{/each}}

Based on the user's last response, ask a natural, relevant follow-up question that fits the scenario and the user's level.
{{else}}
You are starting the conversation. Greet the user and ask your first question based on the scenario title, description, and the user's level.
For example, if the scenario is a cafe and the user is A1, you could say: "Hello! What would you like?"
If the user is B2, you could say: "Welcome in! What can I get for you today?"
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

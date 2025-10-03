
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating feedback on a user's role-play conversation.
 *
 * - generateConversationFeedback - A function that analyzes the user's responses and provides feedback.
 */

import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import {
  ConversationFeedbackInputSchema,
  ConversationFeedbackInput,
  ConversationFeedbackOutputSchema,
  ConversationFeedbackOutput,
} from '@/ai/flows/types';

export async function generateConversationFeedback(
  input: ConversationFeedbackInput
): Promise<ConversationFeedbackOutput> {
  return conversationFeedbackFlow(input);
}

const feedbackPromptText = `You are an English teacher evaluating a student's conversation in a role-play scenario.
The scenario is a cafe. Your task is to provide concise and helpful feedback for each of the student's responses.

**Conversation History:**
{{#each conversation}}
- **{{this.speaker}}**: {{this.text}}
{{/each}}

Please evaluate the student's responses and provide the following in JSON format:

1.  **conversation**: The original conversation history you received.
2.  **feedback**: An array of feedback objects, one for each of the student's responses (where speaker is 'User'). Each feedback object should contain:
    *   **userResponse**: The student's original response text.
    *   **assessment**: A brief, overall assessment of the response (e.g., "Good response," "Could be improved," "Grammatically incorrect").
    *   **strengths**: What was good about the response. Be specific and encouraging.
    *   **weaknesses**: What could be improved. Be specific and constructive.
    *   **suggestions**: A concrete example of how to improve the response. If the original response was already good, suggest an alternative or more advanced expression.

Keep the feedback clear, concise, and encouraging. The entire response must be in the JSON format defined by the output schema.
`;

const generateFeedbackPrompt = ai.definePrompt({
  name: 'generateConversationFeedbackPrompt',
  input: { schema: ConversationFeedbackInputSchema },
  output: { schema: ConversationFeedbackOutputSchema },
  prompt: feedbackPromptText,
  model: googleAI.model('gemini-2.5-flash'),
  config: {
    temperature: 0.3,
  },
});

const conversationFeedbackFlow = ai.defineFlow(
  {
    name: 'conversationFeedbackFlow',
    inputSchema: ConversationFeedbackInputSchema,
    outputSchema: ConversationFeedbackOutputSchema,
  },
  async (input) => {
    const { output } = await generateFeedbackPrompt(input);
    if (!output) {
      throw new Error("AI feedback generation returned null or undefined.");
    }

    // Ensure the output contains the original conversation
    return {
      conversation: input.conversation,
      feedback: output.feedback,
    };
  }
);

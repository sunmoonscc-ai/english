
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating a report on a role-playing conversation.
 *
 * - generateConversationReport - A function that analyzes the conversation and provides feedback.
 */

import {ai} from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import {
    ConversationReportInputSchema,
    ConversationReportOutput,
    ConversationReportOutputSchema
} from "@/ai/flows/types";

export async function generateConversationReport(
  input: { scenarioTitle: string; history: { role: 'user' | 'model'; content: string }[] }
): Promise<ConversationReportOutput> {
  return conversationReportFlow(input);
}

const conversationReportPrompt = ai.definePrompt({
  name: 'conversationReportPrompt',
  input: {schema: ConversationReportInputSchema},
  output: {schema: ConversationReportOutputSchema},
  prompt: `You are a friendly and helpful English teacher. Your task is to provide a detailed report on a role-playing conversation the user had.

The scenario was: {{{scenarioTitle}}}

Here is the conversation history:
{{#each history}}
[{{this.role}}]: {{{this.content}}}
{{/each}}

Please analyze the user's messages (marked with '[user]:') and provide a report.
For each of the user's sentences, provide:
1.  **Feedback**: Be specific. If it was good, explain why (e.g., "Good use of a specific vocabulary word," "Polite and natural phrasing."). If it was awkward or incorrect, explain the issue.
2.  **Suggestion**: Offer a corrected or more natural-sounding version of the user's sentence. If the original was already perfect, you can say so.

Then, provide **Overall Feedback**. This should be a summary of their performance, highlighting their strengths and areas for improvement in a positive and encouraging manner. Start with a compliment.

Your entire response must be in the JSON format defined by the output schema. For the 'original' field in 'feedbackItems', it must be an exact copy of the user's message from the history.
`,
  model: googleAI.model('gemini-2.5-flash'),
});

const conversationReportFlow = ai.defineFlow(
  {
    name: 'conversationReportFlow',
    inputSchema: ConversationReportInputSchema,
    outputSchema: ConversationReportOutputSchema,
  },
  async (input) => {
    const { output } = await conversationReportPrompt(input);
    return output!;
  }
);

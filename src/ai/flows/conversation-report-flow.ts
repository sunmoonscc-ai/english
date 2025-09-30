
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating a report on a role-playing conversation.
 *
 * - generateConversationReport - A function that analyzes the conversation and provides feedback.
 * - ConversationReportInput - The input type for the generateConversationReport function.
 * - ConversationReportOutput - The return type for the generateConversationReport function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const MessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(),
});

const ConversationReportInputSchema = z.object({
  scenarioTitle: z.string().describe("The title of the role-playing scenario."),
  history: z.array(MessageSchema).describe("The full conversation history between the user and the model."),
});
export type ConversationReportInput = z.infer<typeof ConversationReportInputSchema>;

const FeedbackItemSchema = z.object({
    original: z.string().describe("The user's original sentence."),
    feedback: z.string().describe("Specific feedback on the original sentence, explaining what was good, what could be improved, or what was incorrect."),
    suggestion: z.string().describe("A better or alternative way to phrase the sentence."),
});

const ConversationReportOutputSchema = z.object({
  overallFeedback: z.string().describe("Overall feedback on the user's performance in the conversation, written in a friendly and encouraging tone, like a good teacher."),
  feedbackItems: z.array(FeedbackItemSchema).describe("An array of specific feedback for each of the user's sentences."),
});
export type ConversationReportOutput = z.infer<typeof ConversationReportOutputSchema>;


export async function generateConversationReport(
  input: ConversationReportInput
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
  {{#if (this.role === 'user')}}
User: {{{this.content}}}
  {{else}}
AI: {{{this.content}}}
  {{/if}}
{{/each}}

Please analyze the user's messages and provide a report.
For each of the user's sentences, provide:
1.  **Feedback**: Be specific. If it was good, explain why (e.g., "Good use of a specific vocabulary word," "Polite and natural phrasing."). If it was awkward or incorrect, explain the issue.
2.  **Suggestion**: Offer a corrected or more natural-sounding version of the user's sentence. If the original was already perfect, you can say so.

Then, provide **Overall Feedback**. This should be a summary of their performance, highlighting their strengths and areas for improvement in a positive and encouraging manner. Start with a compliment.

Your entire response must be in the JSON format defined by the output schema.
`,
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

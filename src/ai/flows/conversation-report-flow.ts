
'use server';
/**
 * @fileOverview This file defines a Genkit flow for generating a detailed report on a user's role-playing conversation.
 *
 * - generateConversationReport - A function that analyzes the conversation and provides scores and feedback.
 */
import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import {
  ConversationReportInput,
  ConversationReportInputSchema,
  ConversationReportOutput,
  ConversationReportOutputSchema,
} from '@/ai/flows/types';

export async function generateConversationReport(
  input: ConversationReportInput
): Promise<ConversationReportOutput> {
  return generateConversationReportFlow(input);
}

const reportPromptText = `You are an expert English teacher evaluating a student's role-playing conversation.
The scenario was: '{{scenario}}'.

Your task is to provide a comprehensive evaluation in JSON format based on the entire conversation history provided below.

<conversation_history>
{{#each history}}
- **{{role}}**: {{#each content}}{{#if this.text}}{{this.text}}{{/if}}{{/each}}
{{/each}}
</conversation_history>

Based on the conversation, please provide the following in JSON format:

1.  **fluency**: Score (0-100) and provide a comment on the student's conversational flow, hesitations, and ability to keep the conversation going.
2.  **grammarAndVocabulary**: Score (0-100), comment on the accuracy of grammar and the appropriateness of vocabulary used. List major errors with corrections.
3.  **pronunciation**: Score (0-100) and comment on the clarity and correctness of the student's pronunciation (based on text-level analysis).
4.  **taskAchievement**: Score (0-100) and comment on how well the student handled the role-playing scenario and achieved their goals (e.g., successfully ordering a coffee).
5.  **overallFeedback**: Provide a summary of the student's performance, highlighting strengths and key areas for improvement.
6.  **suggestions**: Provide specific, actionable suggestions for the student to improve their conversational skills.

Your entire response must be in the JSON format defined by the output schema.
`;

const generateConversationReportPrompt = ai.definePrompt({
  name: 'generateConversationReportPrompt',
  input: { schema: ConversationReportInputSchema },
  output: { schema: ConversationReportOutputSchema },
  prompt: reportPromptText,
  model: googleAI.model('gemini-2.5-flash'),
  config: {
    temperature: 0.3,
  },
});

const generateConversationReportFlow = ai.defineFlow(
  {
    name: 'generateConversationReportFlow',
    inputSchema: ConversationReportInputSchema,
    outputSchema: ConversationReportOutputSchema,
  },
  async (input) => {
    const { output } = await generateConversationReportPrompt(input);
    if (!output) {
      throw new Error('AI failed to generate a report.');
    }
    return output;
  }
);

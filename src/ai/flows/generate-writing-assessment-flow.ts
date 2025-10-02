'use server';
/**
 * @fileOverview This file defines a Genkit flow for generating a detailed assessment of a student's writing test.
 *
 * - generateWritingAssessment - A function that analyzes the student's answers and provides scores and feedback.
 */
import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import {
  GenerateWritingAssessmentInput,
  GenerateWritingAssessmentInputSchema,
  WritingAssessmentOutput,
  WritingAssessmentOutputSchema,
} from "@/ai/flows/types";

export async function generateWritingAssessment(
  input: GenerateWritingAssessmentInput
): Promise<WritingAssessmentOutput> {
  return generateWritingAssessmentFlow(input);
}

const assessmentPromptText = `You are an experienced English teacher evaluating a student's essay based on the Common European Framework of Reference for Languages (CEFR).
Your task is to provide a comprehensive evaluation in JSON format.

Please evaluate the following essay(s) based on the given topic(s).

{{#each questions}}
---
**Topic/Question {{this.order}}:** {{this.text}}
{{#if this.passage}}
**Associated Passage:** "{{this.passage}}"
{{/if}}
**Student's Answer:**
{{#if this.userAnswer}}{{this.userAnswer}}{{else}}(Not answered){{/if}}
---
{{/each}}

Based on all the student's answers, please provide the following in JSON format:

1.  **cefrLevel**: Determine the student's overall writing proficiency and assign ONE CEFR level from this list: "A1", "A2", "B1", "B2", "C1", "C2".
2.  **cefrLevelDescription**: Briefly explain WHY you chose this CEFR level, referencing the student's performance in their writing.
3.  **relevanceToTopic**: Score (0-100) and comment on how well the answer addresses the topic.
4.  **grammarAndVocabulary**: Score (0-100), comment on grammar/vocabulary, and list major errors.
5.  **organizationAndStructure**: Score (0-100) and comment on the essay's structure and flow.
6.  **contentQuality**: Score (0-100) and comment on the quality and clarity of the ideas.
7.  **strengths**: List specific strengths.
8.  **areasForImprovement**: List specific areas for improvement.
9.  **suggestions**: Provide actionable suggestions for the student.

Your entire response must be in the JSON format defined by the output schema.
`;

const generateWritingAssessmentPrompt = ai.definePrompt({
  name: 'generateWritingAssessmentPrompt',
  input: { schema: GenerateWritingAssessmentInputSchema },
  output: { schema: WritingAssessmentOutputSchema },
  prompt: assessmentPromptText,
  model: googleAI.model('gemini-2.5-flash'),
  config: {
    temperature: 0.4,
  },
});

const generateWritingAssessmentFlow = ai.defineFlow(
  {
    name: 'generateWritingAssessmentFlow',
    inputSchema: GenerateWritingAssessmentInputSchema,
    outputSchema: WritingAssessmentOutputSchema,
  },
  async ({ questions }) => {
    const promptInput = {
      questions: questions.map(q => ({
        ...q,
        userAnswer: q.userAnswer || "",
      }))
    };
    
    const { output } = await generateWritingAssessmentPrompt(promptInput);
    
    if (!output) {
        throw new Error("AI assessment returned null or undefined.");
    }
    return output;
  }
);

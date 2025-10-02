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

const assessmentPromptText = `You are an experienced English teacher evaluating a student's essay.
Please evaluate the following essay based on the given topic.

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

Please provide a comprehensive evaluation in JSON format with the following structure:
{
    "overallScore": <number 0-100>,
    "relevanceToTopic": {
        "score": <number 0-100>,
        "comment": "<specific feedback on how well the answer addresses the topic>"
    },
    "grammarAndVocabulary": {
        "score": <number 0-100>,
        "comment": "<specific feedback on grammar and vocabulary usage>",
        "errors": ["<list of major errors found, e.g., 'Subject-verb agreement error in sentence...'>"]
    },
    "organizationAndStructure": {
        "score": <number 0-100>,
        "comment": "<specific feedback on the essay's structure, flow, and coherence>"
    },
    "contentQuality": {
        "score": <number 0-100>,
        "comment": "<specific feedback on the quality, depth, and clarity of the ideas presented>"
    },
    "strengths": ["<list of specific strengths, e.g., 'Good use of complex sentences'>"],
    "areasForImprovement": ["<list of specific areas to improve, e.g., 'Needs to develop a clearer thesis statement'>"],
    "suggestions": "<Provide specific, actionable suggestions for the student to improve their writing skills.>"
}

Evaluate thoroughly and provide constructive feedback. Your entire response must be in the JSON format defined by the output schema.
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

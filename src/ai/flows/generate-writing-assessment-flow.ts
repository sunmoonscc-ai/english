
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating a detailed assessment of a student's writing test.
 *
 * - generateWritingAssessment - A function that analyzes the student's answers and provides scores and feedback.
 */

import { ai } from '@/ai/genkit';
import {
  GenerateWritingAssessmentInput,
  GenerateWritingAssessmentInputSchema,
  WritingAssessmentOutput,
  WritingAssessmentOutputSchema,
  QuestionWithAnswer
} from "@/ai/flows/types";
import { z } from 'zod';

export async function generateWritingAssessment(
  input: GenerateWritingAssessmentInput
): Promise<WritingAssessmentOutput> {
  return generateWritingAssessmentFlow(input);
}

const assessmentPrompt = ai.definePrompt({
  name: 'writingAssessmentPrompt',
  input: { schema: GenerateWritingAssessmentInputSchema },
  output: { schema: WritingAssessmentOutputSchema },
  prompt: `You are an expert English teacher, specialized in assessing written tests for language learners.
Your task is to provide a detailed, fair, and encouraging assessment for a series of answers provided by a student.

Here are the questions and the student's answers:
{{#each questions}}
---
Question {{this.order}}: {{this.text}}
{{#if this.passage}}
Passage: "{{this.passage}}"
{{/if}}
Student's Answer: "{{#if this.userAnswer}}{{this.userAnswer}}{{else}}(Not answered){{/if}}"
---
{{/each}}

For each question, please provide:
1.  **Scores (1-5 scale)**:
    *   **Grammar**: Rate the grammatical accuracy. 5 is perfect, 1 has many critical errors.
    *   **Vocabulary**: Rate the range, appropriateness, and accuracy of vocabulary. 5 is sophisticated and precise, 1 is very limited or incorrect.
    *   **Clarity**: Rate how clear and understandable the answer is. 5 is perfectly clear, 1 is very difficult to understand.
    *   **Coherence**: Rate the logical flow and structure of the answer. 5 is well-structured and logical, 1 is disjointed and illogical.
2.  **Feedback**: Provide specific, constructive feedback on the student's answer. Point out strengths and weaknesses. If there are errors, explain them and suggest corrections. Keep the tone helpful.

After assessing each question individually, provide:
1.  **Overall Score**: Calculate a weighted average of all individual scores to give a final score out of 5.
2.  **Overall Feedback**: Write a summary paragraph. Start by highlighting the student's strengths. Then, gently point out the main areas for improvement based on the patterns you observed across all answers. End with an encouraging closing remark.

Your entire response MUST be in the JSON format defined by the output schema.
`,
});

const generateWritingAssessmentFlow = ai.defineFlow(
  {
    name: 'generateWritingAssessmentFlow',
    inputSchema: GenerateWritingAssessmentInputSchema,
    outputSchema: WritingAssessmentOutputSchema,
  },
  async ({ questions }) => {

    // Ensure questions are correctly formatted for the prompt
    const promptInput = {
      questions: questions.map(q => ({
        ...q,
        userAnswer: q.userAnswer || "",
      }))
    };

    const { output } = await assessmentPrompt(promptInput);

    // The original questions are already available in the client-side context.
    // Adding them back here was causing a schema validation error.
    if (output) {
      output.assessments.forEach((assessment, index) => {
        // The `question` field is NOT part of the Zod schema, so we don't add it.
        // The client will merge the question data.
      });
    }

    return output!;
  }
);

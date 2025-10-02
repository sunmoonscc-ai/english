
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating an explanation for a quiz question.
 *
 * - generateExplanation - A function that creates a detailed explanation for a question.
 */

import {ai} from '@/ai/genkit';
import { GenerateExplanationInput, GenerateExplanationInputSchema, GenerateExplanationOutputSchema, GenerateExplanationOutput } from '@/ai/flows/types';

export async function generateExplanation(
  input: GenerateExplanationInput
): Promise<GenerateExplanationOutput> {
  return generateExplanationFlow(input);
}

const generateExplanationPrompt = ai.definePrompt({
  name: 'generateExplanationPrompt',
  input: {schema: GenerateExplanationInputSchema},
  output: {schema: GenerateExplanationOutputSchema},
  prompt: `You are an expert English teacher creating explanations for a quiz.
Your task is to provide a clear, detailed, and friendly explanation in ENGLISH for why the given answer is correct, or what constitutes a good answer.
The explanation must be highly readable for an English learner. Use formatting like bullet points, bold text, and line breaks to structure the information clearly.

{{#if passage}}
Passage:
"{{{passage}}}"
{{/if}}

Question:
"{{{questionText}}}"

{{#if options}}
Options:
{{#each options}}
- ({{this.id}}) {{{this.text}}}
{{/each}}
{{/if}}

Correct Answer/Model Answer: {{{answer}}}

Based on the information above, please generate a detailed explanation.
- Start with a clear statement of why the answer is correct or what a good response should include.
- Explain the relevant grammatical rules or vocabulary in detail.
- If it's a multiple-choice question, explain why the other options are incorrect.
- For an essay or short-answer question, break down the components of a strong answer.
- Use bullet points or numbered lists to break down complex information.
- Keep the tone helpful and encouraging.
- The entire explanation MUST be in English.
`,
});

const generateExplanationFlow = ai.defineFlow(
  {
    name: 'generateExplanationFlow',
    inputSchema: GenerateExplanationInputSchema,
    outputSchema: GenerateExplanationOutputSchema,
  },
  async (input) => {
    const { output } = await ai.generate({
        prompt: {
            ...generateExplanationPrompt,
            input,
        },
        model: 'gemini-1.5-flash-latest'
    });
    return output!;
  }
);

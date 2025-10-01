
'use server';

/**
 * @fileOverview This file defines a Genkit flow for generating an explanation for a quiz question.
 *
 * - generateExplanation - A function that creates a detailed explanation for a question.
 * - GenerateExplanationInput - The input type for the generateExplanation function.
 * - GenerateExplanationOutput - The return type for the generateExplanation function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const OptionSchema = z.object({
    id: z.string(),
    text: z.string(),
});

const GenerateExplanationInputSchema = z.object({
  questionText: z.string().describe('The text of the quiz question.'),
  options: z.array(OptionSchema).optional().describe('The multiple-choice options for the question.'),
  answer: z.string().describe('The correct answer. For multiple-choice, this is the ID of the correct option (e.g., "a", "b"). For short-answer, this is the correct text.'),
});
export type GenerateExplanationInput = z.infer<typeof GenerateExplanationInputSchema>;

const GenerateExplanationOutputSchema = z.object({
  explanation: z.string().describe('A detailed explanation of why the answer is correct, written in a friendly and informative tone suitable for an English learner. The explanation should be in Korean.'),
});
export type GenerateExplanationOutput = z.infer<typeof GenerateExplanationOutputSchema>;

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
Your task is to provide a clear, detailed, and friendly explanation for why the given answer is correct. The explanation must be in Korean.

Question:
"{{{questionText}}}"

{{#if options}}
Options:
{{#each options}}
- ({{this.id}}) {{{this.text}}}
{{/each}}
{{/if}}

Correct Answer: {{{answer}}}

Based on the information above, please generate a detailed explanation.
- Explain the grammatical rules or vocabulary involved.
- Explain why the other options are incorrect, if applicable.
- Keep the tone helpful and encouraging for an English language learner.
- The entire explanation must be in Korean.
`,
});

const generateExplanationFlow = ai.defineFlow(
  {
    name: 'generateExplanationFlow',
    inputSchema: GenerateExplanationInputSchema,
    outputSchema: GenerateExplanationOutputSchema,
  },
  async (input) => {
    const { output } = await generateExplanationPrompt(input);
    return output!;
  }
);

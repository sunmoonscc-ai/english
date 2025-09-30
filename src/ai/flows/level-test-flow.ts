'use server';

/**
 * @fileOverview This file defines a Genkit flow for evaluating a user's English writing level.
 *
 * - levelTest - A function that assesses the writing and returns a CEFR level.
 * - LevelTestInput - The input type for the levelTest function.
 * - LevelTestOutput - The return type for the levelTest function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const LevelTestInputSchema = z.object({
  writing: z.string().describe('A piece of text written by the user in English.'),
});
export type LevelTestInput = z.infer<typeof LevelTestInputSchema>;

const LevelTestOutputSchema = z.object({
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).describe('The estimated CEFR level of the user.'),
  feedback: z.string().describe('Brief feedback on the user\'s writing.'),
});
export type LevelTestOutput = z.infer<typeof LevelTestOutputSchema>;

export async function levelTest(
  input: LevelTestInput
): Promise<LevelTestOutput> {
  return levelTestFlow(input);
}

const levelTestPrompt = ai.definePrompt({
  name: 'levelTestPrompt',
  input: {schema: LevelTestInputSchema},
  output: {schema: LevelTestOutputSchema},
  prompt: `You are an expert English teacher specializing in CEFR level assessment. Analyze the following text written by a student and determine their proficiency level according to the Common European Framework of Reference for Languages (CEFR).

The levels are A1, A2, B1, B2, C1, C2.

The user was asked to answer questions or write freely based on a prompt. Evaluate the provided text based on grammar, vocabulary, coherence, and complexity. Provide a brief, encouraging feedback on their writing.

Student's writing:
"{{{writing}}}"

Based on your analysis, determine the CEFR level and provide feedback. Respond only with the JSON object.
`,
});

const levelTestFlow = ai.defineFlow(
  {
    name: 'levelTestFlow',
    inputSchema: LevelTestInputSchema,
    outputSchema: LevelTestOutputSchema,
  },
  async input => {
    const {output} = await levelTestPrompt(input);
    return output!;
  }
);


'use server';

/**
 * @fileOverview This file defines a Genkit flow for evaluating a user's English level based on a quiz score.
 *
 * - levelTest - A function that assesses the score and returns a CEFR level.
 * - LevelTestInput - The input type for the levelTest function.
 * - LevelTestOutput - The return type for the levelTest function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const LevelTestInputSchema = z.object({
  score: z.number().describe('The number of correct answers.'),
  total: z.number().describe('The total number of questions.'),
});
export type LevelTestInput = z.infer<typeof LevelTestInputSchema>;

const LevelTestOutputSchema = z.object({
  level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).describe('The estimated CEFR level of the user.'),
});
export type LevelTestOutput = z.infer<typeof LevelTestOutputSchema>;

export async function levelTest(
  input: LevelTestInput
): Promise<LevelTestOutput> {
  return levelTestFlow(input);
}

const levelTestFlow = ai.defineFlow(
  {
    name: 'levelTestFlow',
    inputSchema: LevelTestInputSchema,
    outputSchema: LevelTestOutputSchema,
  },
  async ({score, total}) => {
    const percentage = (score / total) * 100;
    let level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

    if (percentage < 40) {
        level = 'A1';
    } else if (percentage < 60) {
        level = 'A2';
    } else if (percentage < 80) {
        level = 'B1';
    } else {
        level = 'B2';
    }
    // C1 and C2 are not assigned in this quiz.
    
    return { level };
  }
);

'use server';

/**
 * @fileOverview This file defines a Genkit flow for translating lesson content into a specified language.
 *
 * - translateLessonContent - A function that translates lesson content.
 * - TranslateLessonContentInput - The input type for the translateLessonContent function.
 * - TranslateLessonContentOutput - The return type for the translateLessonContent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const TranslateLessonContentInputSchema = z.object({
  lessonContent: z.string().describe('The lesson content to be translated.'),
  targetLanguage: z.string().describe('The language to translate the lesson content into.'),
});
export type TranslateLessonContentInput = z.infer<typeof TranslateLessonContentInputSchema>;

const TranslateLessonContentOutputSchema = z.object({
  translatedContent: z.string().describe('The translated lesson content.'),
});
export type TranslateLessonContentOutput = z.infer<typeof TranslateLessonContentOutputSchema>;

export async function translateLessonContent(
  input: TranslateLessonContentInput
): Promise<TranslateLessonContentOutput> {
  return translateLessonContentFlow(input);
}

const translateLessonContentPrompt = ai.definePrompt({
  name: 'translateLessonContentPrompt',
  input: {schema: TranslateLessonContentInputSchema},
  output: {schema: TranslateLessonContentOutputSchema},
  prompt: `Translate the following lesson content into {{{targetLanguage}}}.
If you see "Learning History", translate it to "학습 내역" in Korean.
Keep the translation natural and appropriate for a learning context.

Lesson Content: {{{lessonContent}}}`,
});

const translateLessonContentFlow = ai.defineFlow(
  {
    name: 'translateLessonContentFlow',
    inputSchema: TranslateLessonContentInputSchema,
    outputSchema: TranslateLessonContentOutputSchema,
  },
  async input => {
    const {output} = await translateLessonContentPrompt(input);
    return output!;
  }
);

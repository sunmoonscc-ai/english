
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
  lessonContent: z.string().describe('The lesson content to be translated. It can contain multiple texts separated by "\\n<br/>\\n".'),
  targetLanguage: z.string().describe('The language to translate the lesson content into.'),
});
export type TranslateLessonContentInput = z.infer<typeof TranslateLessonContentInputSchema>;

const TranslateLessonContentOutputSchema = z.object({
  translatedContent: z.string().describe('The translated lesson content. If the input was batched, the output should also be separated by "\\n<br/>\\n" in the same order.'),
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
The input may contain multiple texts separated by "\\n<br/>\\n".
Preserve this separator in your output, translating each part accordingly.
Keep the translation natural and appropriate for a learning context.

Lesson Content:
{{{lessonContent}}}`,
});

const translateLessonContentFlow = ai.defineFlow(
  {
    name: 'translateLessonContentFlow',
    inputSchema: TranslateLessonContentInputSchema,
    outputSchema: TranslateLessonContentOutputSchema,
  },
  async input => {
    if (input.targetLanguage.toLowerCase() === 'english') {
        return { translatedContent: input.lessonContent };
    }
    const {output} = await translateLessonContentPrompt(input);
    return output!;
  }
);

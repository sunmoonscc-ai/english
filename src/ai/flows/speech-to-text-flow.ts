
'use server';
/**
 * @fileOverview A Genkit flow for converting speech to text.
 *
 * - speechToText - A function that transcribes audio data to text.
 */

import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { z } from 'zod';

const SpeechToTextInputSchema = z.object({
  audioDataUri: z.string().describe(
    "A chunk of audio, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
  ),
});
export type SpeechToTextInput = z.infer<typeof SpeechToTextInputSchema>;

const SpeechToTextOutputSchema = z.object({
  text: z.string().describe('The transcribed text from the audio.'),
});
export type SpeechToTextOutput = z.infer<typeof SpeechToTextOutputSchema>;


export async function speechToText(
  input: SpeechToTextInput
): Promise<SpeechToTextOutput> {
  return speechToTextFlow(input);
}


const speechToTextFlow = ai.defineFlow(
  {
    name: 'speechToTextFlow',
    inputSchema: SpeechToTextInputSchema,
    outputSchema: SpeechToTextOutputSchema,
  },
  async ({ audioDataUri }) => {
    const model = googleAI.model('gemini-2.5-flash');
    
    const result = await ai.generate({
      model,
      prompt: [
        { text: "Transcribe the following audio. Respond only with the transcribed text and nothing else." },
        { media: { url: audioDataUri } },
      ],
      config: {
        temperature: 0, // Lower temperature for more deterministic transcription
      },
    });

    const text = result.text?.trim() || '';
    
    return { text };
  }
);

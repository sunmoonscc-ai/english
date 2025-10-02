
/**
 * @fileOverview Genkit AI configuration with Google AI (Gemini) plugin
 */
import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

// Genkit 인스턴스 생성 및 Google AI 플러그인 등록
export const ai = genkit({
  plugins: [
    googleAI({
      apiVersion: 'v1',
      apiKey: "AIzaSyB_kI-dLoyO3gVRDVQ16tiTqBc3fY4_OcU"
    }),
  ],
});

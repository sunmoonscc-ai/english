import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

// Register flows
import '@/ai/flows/level-test-flow.ts';
import '@/ai/flows/generate-explanation-flow.ts';
import '@/ai/flows/user-management-flow.ts';


export const ai = genkit({
  plugins: [googleAI()],
  model: 'googleai/gemini-1.5-flash-latest',
});

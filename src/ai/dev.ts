
// This is the entry point for running Genkit in development.
//
// `genkit start` expects to be able to load and evaluate this file,
// so it is important that it does not have any side effects that are
// not related to Genkit initialization.
//
// An example of a side effect would be starting a web server.

import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

// Register flows
import '@/ai/flows/level-test-flow.ts';
import '@/ai/flows/generate-explanation-flow.ts';
import '@/ai/flows/user-management-flow.ts';
import '@/ai/flows/generate-writing-assessment-flow.ts';
import '@/ai/flows/conversation-feedback-flow.ts';
import '@/ai/flows/continue-conversation-flow.ts';
import '@/ai/flows/speech-to-text-flow.ts';


export default genkit({
  plugins: [googleAI()],
  flowStateStore: 'firebase',
  traceStore: 'firebase',
});

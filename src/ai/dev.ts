
// This is the entry point for running Genkit in development.
//
// `genkit start` expects to be able to load and evaluate this file,
// so it is important that it does not have any side effects that are
// not related to Genkit initialization.
//
// An example of a side effect would be starting a web server.

import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

// Register flows
import '@/ai/flows/level-test-flow.ts';
import '@/ai/flows/generate-explanation-flow.ts';
import '@/ai/flows/user-management-flow.ts';
import '@/ai/flows/generate-writing-assessment-flow.ts';
import '@/ai/flows/role-play-flow.ts';
import '@/ai/flows/generate-scenario-flow.ts';
import '@/ai/flows/conversation-report-flow.ts';


export default genkit({
  plugins: [googleAI({
    apiVersion: 'v1beta'
  })],
  flowStateStore: 'firebase',
  traceStore: 'firebase',
});

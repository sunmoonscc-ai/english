
import { config } from 'dotenv';
config();

import '@/ai/flows/translate-lesson-content.ts';
import '@/ai/flows/level-test-flow.ts';
import '@/ai/flows/role-play-flow.ts';
import '@/ai/flows/conversation-report-flow.ts';
import '@/ai/flows/generate-explanation-flow.ts';
import '@/ai/flows/user-management-flow.ts';
import '@/ai/flows/generate-scenario-flow.ts';

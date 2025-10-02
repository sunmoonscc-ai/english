
import { z } from 'zod';
import type { Question } from '@/app/(app)/level-test/reading/page';

// For generate-explanation-flow.ts
const OptionSchema = z.object({
    id: z.string(),
    text: z.string(),
});

export const GenerateExplanationInputSchema = z.object({
  questionText: z.string().describe('The text of the quiz question.'),
  options: z.array(OptionSchema).optional().describe('The multiple-choice options for the question.'),
  answer: z.string().describe('The correct answer. For multiple-choice, this is the ID of the correct option (e.g., "a", "b"). For short-answer, this is the correct text. For essays, this may be a model answer or empty.'),
  passage: z.string().optional().describe('An optional passage or context associated with the question.'),
});
export type GenerateExplanationInput = z.infer<typeof GenerateExplanationInputSchema>;

export const GenerateExplanationOutputSchema = z.object({
  explanation: z.string().describe('A detailed explanation of why the answer is correct, written in English with good readability (using line breaks and bullet points).'),
});
export type GenerateExplanationOutput = z.infer<typeof GenerateExplanationOutputSchema>;


// For conversation-report-flow.ts
const MessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(),
});

export const ConversationReportInputSchema = z.object({
  scenarioTitle: z.string().describe("The title of the role-playing scenario."),
  history: z.array(MessageSchema).describe("The full conversation history between the user and the model."),
});
export type ConversationReportInput = z.infer<typeof ConversationReportInputSchema>;

const FeedbackItemSchema = z.object({
    original: z.string().describe("The user's original sentence."),
    feedback: z.string().describe("Specific feedback on the original sentence, explaining what was good, what could be improved, or what was incorrect."),
    suggestion: z.string().describe("A better or alternative way to phrase the sentence."),
});

export const ConversationReportOutputSchema = z.object({
  overallFeedback: z.string().describe("Overall feedback on the user's performance in the conversation, written in a friendly and encouraging tone, like a good teacher."),
  feedbackItems: z.array(FeedbackItemSchema).describe("An array of specific feedback for each of the user's sentences."),
});
export type ConversationReportOutput = z.infer<typeof ConversationReportOutputSchema>;


// For generate-scenario-flow.ts
export const GenerateScenarioInputSchema = z.object({
  place: z.string().describe('The location of the scenario (e.g., Cafe, Airport).'),
  situation: z.string().describe('A brief description of what the user should do (e.g., Ordering a coffee, Checking in for a flight).'),
});
export type GenerateScenarioInput = z.infer<typeof GenerateScenarioInputSchema>;

export const GenerateScenarioOutputSchema = z.object({
  agentName: z.string().describe("The name of the AI's character (e.g., Barista, Waiter, Airline Staff)."),
  welcomeMessage: z.string().describe("The first message the AI agent will say to start the conversation."),
  prompt: z.string().describe("A detailed prompt for the AI model defining its persona, the context, its goal, and constraints. This prompt guides all subsequent AI responses in the conversation."),
  instruction: z.string().describe("A short, user-facing instruction explaining what they need to do in the scenario."),
});
export type GenerateScenarioOutput = z.infer<typeof GenerateScenarioOutputSchema>;


// For role-play-flow.ts
const HistoryMessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(),
});

export const RolePlayInputSchema = z.object({
  scenarioPrompt: z.string().describe("The initial prompt defining the AI's role and the situation."),
  history: z.array(HistoryMessageSchema).describe("The conversation history between the user and the model."),
});

export type RolePlayInput = z.infer<typeof RolePlayInputSchema>;

export const RolePlayOutputSchema = z.object({
  response: z.string().describe("The AI's next response in the conversation."),
});

export type RolePlayOutput = z.infer<typeof RolePlayOutputSchema>;


// For generate-writing-assessment-flow.ts
export type QuestionWithAnswer = Question & { userAnswer: string };

const QuestionWithAnswerSchema = z.object({
  id: z.string(),
  passage: z.string().optional(),
  text: z.string(),
  type: z.enum(['multiple-choice', 'short-answer', 'essay']),
  options: z.array(z.object({ id: z.string(), text: z.string() })).optional(),
  essayPrompts: z.array(z.object({ type: z.string(), prompt: z.string() })).optional(),
  answer: z.string(),
  explanation: z.string(),
  order: z.number(),
  userAnswer: z.string(),
});


export const GenerateWritingAssessmentInputSchema = z.object({
  questions: z.array(QuestionWithAnswerSchema).describe("An array of questions, each with the student's answer."),
});
export type GenerateWritingAssessmentInput = z.infer<typeof GenerateWritingAssessmentInputSchema>;


const DetailedScoreSchema = z.object({
  score: z.number().min(0).max(100).describe("Score for this category (0-100)."),
  comment: z.string().describe("Specific feedback comment for this category."),
});

const GrammarScoreSchema = DetailedScoreSchema.extend({
    errors: z.array(z.string()).describe("A list of major grammatical or vocabulary errors found.")
});

export const WritingAssessmentOutputSchema = z.object({
  cefrLevel: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).describe("The student's estimated CEFR level for writing."),
  cefrLevelDescription: z.string().describe("A brief explanation for why the CEFR level was assigned."),
  relevanceToTopic: DetailedScoreSchema,
  grammarAndVocabulary: GrammarScoreSchema,
  organizationAndStructure: DetailedScoreSchema,
  contentQuality: DetailedScoreSchema,
  strengths: z.array(z.string()).describe("A list of the student's strengths."),
  areasForImprovement: z.array(z.string()).describe("A list of areas for the student to improve upon."),
  suggestions: z.string().describe("Specific, actionable suggestions for improvement."),
});
export type WritingAssessmentOutput = z.infer<typeof WritingAssessmentOutputSchema>;

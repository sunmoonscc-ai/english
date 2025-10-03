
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


// For conversation flows
const ConversationTurnSchema = z.object({
  speaker: z.enum(['AI', 'User']),
  text: z.string(),
});
export type ConversationTurn = z.infer<typeof ConversationTurnSchema>;

// For conversation-feedback-flow.ts
export const ConversationFeedbackInputSchema = z.object({
  title: z.string().describe("The title of the role-play scenario."),
  description: z.string().optional().describe("The description of the role-play scenario."),
  conversation: z.array(ConversationTurnSchema),
});
export type ConversationFeedbackInput = z.infer<typeof ConversationFeedbackInputSchema>;

const FeedbackItemSchema = z.object({
    userResponse: z.string().describe("The original response from the user."),
    assessment: z.string().describe("A brief, overall assessment of the response (e.g., 'Good', 'Could be improved')."),
    strengths: z.string().describe("What was good about the response."),
    weaknesses: z.string().describe("What could be improved in the response."),
    suggestions: z.string().describe("A concrete example of an improved response."),
});

export const ConversationFeedbackOutputSchema = z.object({
  conversation: z.array(ConversationTurnSchema).describe("The original conversation history."),
  feedback: z.array(FeedbackItemSchema).describe("An array of feedback objects for each user response."),
});
export type ConversationFeedbackOutput = z.infer<typeof ConversationFeedbackOutputSchema>;


// For continue-conversation-flow.ts
export const ContinueConversationInputSchema = z.object({
  title: z.string().describe("The title of the role-play scenario."),
  description: z.string().optional().describe("The description of the role-play scenario."),
  conversation: z.array(ConversationTurnSchema),
  userLevel: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).describe("The user's CEFR English level."),
});
export type ContinueConversationInput = z.infer<typeof ContinueConversationInputSchema>;

export const ContinueConversationOutputSchema = z.object({
  nextQuestion: z.string().describe("The next question for the AI to ask the user, based on the conversation context."),
});
export type ContinueConversationOutput = z.infer<typeof ContinueConversationOutputSchema>;

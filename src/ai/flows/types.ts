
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

// For role-play-flow.ts
export const MessageSchema = z.object({
  role: z.enum(['user', 'model']),
  content: z.string(),
});
export const conversationHistorySchema = z.array(MessageSchema);
export type ConversationMessage = z.infer<typeof MessageSchema>;


export const RolePlayInputSchema = z.object({
    scenarioPrompt: z.string().describe("The initial prompt describing the role-playing scenario."),
    history: conversationHistorySchema.describe("The history of the conversation so far."),
});
export type RolePlayInput = z.infer<typeof RolePlayInputSchema>;

export const RolePlayOutputSchema = z.object({
    response: z.string().describe("The AI's next response in the conversation."),
});
export type RolePlayOutput = z.infer<typeof RolePlayOutputSchema>;


// For conversation-report-flow.ts
export const ConversationReportInputSchema = z.object({
  scenario: z.string().describe('The role-playing scenario.'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        content: z.array(z.object({ text: z.string() })),
      })
    )
    .describe('The full conversation history.'),
});
export type ConversationReportInput = z.infer<typeof ConversationReportInputSchema>;

const FeedbackSchema = z.object({
  score: z.number().describe('A score from 0-100 for the category.'),
  comment: z.string().describe('Specific feedback for the category.'),
});

const GrammarFeedbackSchema = FeedbackSchema.extend({
  errors: z.array(z.string()).describe('A list of major grammatical or vocabulary errors with corrections.'),
});


export const ConversationReportOutputSchema = z.object({
    fluency: FeedbackSchema,
    grammarAndVocabulary: GrammarFeedbackSchema,
    pronunciation: FeedbackSchema,
    taskAchievement: FeedbackSchema,
    overallFeedback: z.string().describe('A summary of the student\'s performance.'),
    suggestions: z.string().describe('Actionable suggestions for improvement.'),
});

export type ConversationReportOutput = z.infer<typeof ConversationReportOutputSchema>;

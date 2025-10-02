
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy, query } from 'firebase/firestore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, Trash2, Edit, PlusCircle, ArrowLeft, Wand2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Question } from '../../../level-test/reading/page';
import { generateExplanation } from '@/ai/flows/generate-explanation-flow';
import { useLoading } from '@/contexts/loading-context';

const questionFormSchema = z.object({
  passage: z.string().optional(),
  text: z.string().min(1, 'Question text is required.'),
  type: z.enum(['short-answer', 'essay']),
  answer: z.string(), // No longer always required, logic is handled in .refine
  explanation: z.string().min(1, 'Explanation is required.'),
  order: z.coerce.number().min(1, 'Order must be at least 1.'),
}).refine(data => {
    if (data.type === 'short-answer') {
        return data.answer.trim().length > 0;
    }
    return true; // Essay questions don't need an answer
}, {
    message: 'An answer must be provided for Short Answer questions.',
    path: ['answer'],
});

type QuestionFormValues = z.infer<typeof questionFormSchema>;

const QuestionForm = ({
  question,
  onSave,
  onCancel,
}: {
  question?: Question | null;
  onSave: (data: QuestionFormValues, questionId?: string) => Promise<void>;
  onCancel: () => void;
}) => {
  const { toast } = useToast();
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { withLoading } = useLoading();

  const form = useForm<QuestionFormValues>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: question
      ? {
          ...question,
          passage: question.passage || '',
          type: (question.type === 'multiple-choice' ? 'short-answer' : question.type) as 'short-answer' | 'essay', // handle old data
          answer: question.answer || '',
        }
      : {
          passage: '',
          text: '',
          type: 'short-answer',
          answer: '',
          explanation: '',
          order: 1,
        },
  });

  const questionType = form.watch('type');

  const handleGenerateExplanation = async () => {
    const values = form.getValues();

    if (!values.text) {
        toast({
            variant: "destructive",
            title: "Missing Information",
            description: "To generate an AI explanation, please provide the question text.",
        });
        return;
    }
    
    // Only require an answer for short-answer questions
    if (values.type === 'short-answer' && !values.answer) {
        toast({
            variant: "destructive",
            title: "Missing Information",
            description: "Please provide a model answer before generating the explanation for a short-answer question.",
        });
        return;
    }

    setIsAiLoading(true);
    await withLoading(async () => {
      try {
          const result = await generateExplanation({
              passage: values.passage,
              questionText: values.text,
              // Only pass answer if it's relevant and exists
              answer: values.type === 'short-answer' ? values.answer : `A good essay for this topic would discuss...`,
          });
          form.setValue('explanation', result.explanation, { shouldValidate: true });
          toast({ title: "Success", description: "AI has generated an explanation." });
      } catch (error) {
          console.error("Error generating explanation:", error);
          toast({
              variant: "destructive",
              title: "AI Explanation Failed",
              description: "An error occurred while generating the explanation. Please try again."
          });
      }
    });
    setIsAiLoading(false);
  };


  const onSubmit = async (data: QuestionFormValues) => {
    setIsSubmitting(true);
    await onSave(data, question?.id);
    setIsSubmitting(false);
  };
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>{question ? 'Edit Question' : 'Add New Question'}</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
                control={form.control}
                name="order"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Question Order</FormLabel>
                    <FormControl>
                    <Input type="number" placeholder="1" {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />

            <FormField
              control={form.control}
              name="passage"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Passage (Optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Enter a passage or context for the question if needed." {...field} rows={5}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="text"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Question Text</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., Write an email to your manager asking for a day off." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                <FormItem className="space-y-3">
                    <FormLabel>Question Type</FormLabel>
                    <FormControl>
                    <RadioGroup
                        onValueChange={field.onChange}
                        value={field.value}
                        className="flex space-x-4"
                    >
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl><RadioGroupItem value="short-answer" /></FormControl>
                            <FormLabel className="font-normal">Short Answer</FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl><RadioGroupItem value="essay" /></FormControl>
                            <FormLabel className="font-normal">Essay</FormLabel>
                        </FormItem>
                    </RadioGroup>
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
            
            <FormField
                control={form.control}
                name="answer"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>
                        Model Answer / Keywords 
                        {questionType === 'essay' && <span className="text-muted-foreground"> (Optional)</span>}
                    </FormLabel>
                    <FormControl>
                        <Textarea placeholder="Enter a model answer or keywords for evaluation." {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
            />

            <FormField
              control={form.control}
              name="explanation"
              render={({ field }) => (
                <FormItem>
                  <div className="flex justify-between items-center">
                    <FormLabel>Explanation</FormLabel>
                    <Button type="button" variant="outline" size="sm" onClick={handleGenerateExplanation} disabled={isAiLoading || isSubmitting}>
                        {isAiLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                        Generate with AI
                    </Button>
                  </div>
                  <FormControl>
                    <Textarea placeholder="Explain what makes a good answer, or use AI generation." {...field} rows={8}/>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-2">
              <Button type="submit" disabled={isSubmitting || isAiLoading}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Question
              </Button>
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

const QuestionList = ({ questions, setEditingQuestion, handleDeleteQuestion }: { questions: Question[], setEditingQuestion: (q: Question | null) => void, handleDeleteQuestion: (id: string) => Promise<void> }) => {

    return (
        <ul className="space-y-4">
        {questions.map((q) => (
            <li key={q.id} className="rounded-lg border p-4">
            <div className="flex justify-between items-start">
                <div className="flex-1">
                    <p className="font-semibold">{q.order}. {q.text}</p>
                    <p className="text-sm text-blue-500 font-mono mt-1 capitalize">[{q.type.replace('-', ' ')}]</p>
                    <p className="text-sm text-green-600 mt-1 truncate">
                        Model Answer: {q.answer || "N/A"}
                    </p>
                </div>
                <div className="flex gap-2 ml-4">
                <Button variant="outline" size="icon" onClick={() => setEditingQuestion(q)}>
                    <Edit className="h-4 w-4" />
                </Button>
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="icon">
                        <Trash2 className="h-4 w-4" />
                    </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                        This will permanently delete this question. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDeleteQuestion(q.id)} className="bg-destructive hover:bg-destructive/90">
                        Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
                </div>
            </div>
            </li>
        ))}
        {questions.length === 0 && (
            <p className="text-center text-muted-foreground">No questions found. Add one to get started!</p>
        )}
        </ul>
    );
};

export default function ManageWritingQuestionsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [editingQuestion, setEditingQuestion] = useState<Question | null | undefined>(undefined); // undefined: list, null: new, Question: edit
  const { toast } = useToast();
  const { withLoading } = useLoading();

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';
  const questionsCollection = "writingTestQuestions";

  const fetchQuestions = useCallback(async () => {
    try {
      const q = query(collection(db, questionsCollection), orderBy("order"));
      const querySnapshot = await getDocs(q);
      const fetchedQuestions = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Question));
      setQuestions(fetchedQuestions);
    } catch (error) {
      console.error("Error fetching questions:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not load questions."
      });
    }
  }, [toast]);

  useEffect(() => {
    if (loading) return;
    if (!isAdmin) {
      router.replace('/dashboard');
      return;
    }
    withLoading(fetchQuestions);
  }, [user, loading, router, isAdmin, fetchQuestions, withLoading]);

  const handleSaveQuestion = async (data: QuestionFormValues, questionId?: string) => {
    await withLoading(async () => {
      // Ensure we don't save undefined fields from the form
      const finalData: Partial<QuestionFormValues> = {
        order: data.order,
        passage: data.passage || "",
        text: data.text,
        type: data.type,
        answer: data.answer || "",
        explanation: data.explanation,
      };

      try {
        if (questionId) {
          const questionDocRef = doc(db, questionsCollection, questionId);
          await updateDoc(questionDocRef, finalData);
          toast({ title: "Success", description: "Question updated successfully." });
        } else {
          await addDoc(collection(db, questionsCollection), finalData);
          toast({ title: "Success", description: "Question added successfully." });
        }

        setEditingQuestion(undefined);
        await fetchQuestions();

      } catch (error) {
        console.error("Error saving question:", error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Could not save the question."
        });
      }
    });
  };

  const handleDeleteQuestion = async (questionId: string) => {
    await withLoading(async () => {
      try {
        await deleteDoc(doc(db, questionsCollection, questionId));
        toast({ title: "Success", description: "Question deleted successfully." });
        setQuestions(prev => prev.filter(q => q.id !== questionId));
      } catch (error) {
        console.error("Error deleting question:", error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Could not delete the question."
        });
      }
    });
  };


  if (loading || !isAdmin) {
    return null;
  }

  if (editingQuestion !== undefined) {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <QuestionForm
          question={editingQuestion}
          onSave={handleSaveQuestion}
          onCancel={() => setEditingQuestion(undefined)}
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle>Manage Writing Test Questions</CardTitle>
            <CardDescription>Add, edit, or delete writing test questions (Short Answer, Essay).</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => router.push('/level-test/manage')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Categories
            </Button>
            <Button onClick={() => setEditingQuestion(null)}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add Question
            </Button>
          </div>
        </CardHeader>
        <CardContent>
            <QuestionList 
              questions={questions}
              setEditingQuestion={setEditingQuestion}
              handleDeleteQuestion={handleDeleteQuestion}
            />
        </CardContent>
      </Card>
    </div>
  );
}

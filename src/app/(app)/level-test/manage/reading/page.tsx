
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { db } from '@/lib/firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy, query } from 'firebase/firestore';
import { useForm, useFieldArray } from 'react-hook-form';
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
import { Label } from "@/components/ui/label";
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
import { GenerateExplanationInput } from '@/ai/flows/types';
import { useLoading } from '@/contexts/loading-context';

const essayPromptSchema = z.object({
  type: z.string(),
  prompt: z.string(),
});

const questionFormSchema = z.object({
  passage: z.string().optional(),
  text: z.string().min(1, 'Question text is required.'),
  type: z.enum(['multiple-choice', 'short-answer', 'essay']),
  options: z.array(z.object({
    id: z.string(),
    text: z.string(),
  })).optional(),
  essayPrompts: z.array(essayPromptSchema).optional(),
  answer: z.string(),
  explanation: z.string().min(1, 'Explanation is required.'),
  order: z.coerce.number().min(1, 'Order must be at least 1.'),
}).refine(data => {
    if (data.type === 'multiple-choice') {
        return data.options && data.options.length === 4 && data.options.every(opt => opt.text.trim().length > 0) && data.answer.trim().length > 0;
    }
    return true;
}, {
    message: 'For multiple-choice questions, 4 options and a selected answer are required.',
    path: ['options'],
}).refine(data => {
    if (data.type === 'short-answer') {
        return data.answer.trim().length > 0;
    }
    return true;
}, {
    message: 'An answer must be provided for Short Answer questions.',
    path: ['answer'],
}).refine(data => {
    if (data.type === 'essay') {
      const prompts = data.essayPrompts || [];
      const filledPrompts = prompts.filter(p => p.type.trim() && p.prompt.trim());
      const partiallyFilled = prompts.some(p => (p.type.trim() && !p.prompt.trim()) || (!p.type.trim() && p.prompt.trim()));
      
      if (partiallyFilled) return false; 
      if (filledPrompts.length === 0) return false;
    }
    return true;
}, {
    message: 'For essay questions, at least one prompt (Type and Text) is required. Partially filled prompts are not allowed.',
    path: ['essayPrompts'],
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

  const defaultOptions = [
    { id: '1', text: '' }, { id: '2', text: '' }, { id: '3', text: '' }, { id: '4', text: '' },
  ];

  const defaultEssayPrompts = [
    { type: '', prompt: '' },
    { type: '', prompt: '' },
    { type: '', prompt: '' },
  ];

  const form = useForm<QuestionFormValues>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: question
      ? {
          ...question,
          passage: question.passage || '',
          options: question.type === 'multiple-choice' && question.options && question.options.length === 4 ? question.options : defaultOptions,
          essayPrompts: question.type === 'essay' && question.essayPrompts && question.essayPrompts.length > 0 ? 
            [...question.essayPrompts, ...Array(Math.max(0, 3 - question.essayPrompts.length)).fill({ type: '', prompt: '' })]
            : defaultEssayPrompts,
          answer: question.answer || '',
        }
      : {
          passage: '',
          text: '',
          type: 'multiple-choice',
          options: defaultOptions,
          essayPrompts: defaultEssayPrompts,
          answer: '',
          explanation: '',
          order: 1,
        },
  });
  
  const questionType = form.watch('type');
  const { fields } = useFieldArray({
    control: form.control,
    name: "essayPrompts",
  });

  const handleGenerateExplanation = async () => {
    const values = form.getValues();

    let isReady = false;
    if (values.type === 'multiple-choice') {
        isReady = !!(values.text && values.answer && values.options?.every(opt => opt.text));
    } else if (values.type === 'short-answer') {
        isReady = !!(values.text && values.answer);
    } else if (values.type === 'essay') {
        const filledPrompts = values.essayPrompts?.filter(p => p.type.trim() && p.prompt.trim()) || [];
        isReady = !!(values.text && filledPrompts.length > 0);
    }


    if (!isReady) {
        toast({
            variant: "destructive",
            title: "Missing Information",
            description: "To generate an AI explanation, please provide the question text and any required answer/options for the selected type.",
        });
        return;
    }

    setIsAiLoading(true);
    await withLoading(async () => {
      try {
          const input: GenerateExplanationInput = {
              passage: values.passage,
              questionText: values.text,
              options: values.type === 'multiple-choice' ? values.options : undefined,
              answer: values.answer || "A good essay for this topic would discuss...",
          };
          
          const { explanation } = await generateExplanation(input);

          form.setValue('explanation', explanation, { shouldValidate: true });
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
        <CardDescription>Manage questions for the Reading test here. You can create multiple choice, short answer, and essay questions.</CardDescription>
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
                  <FormLabel>Question Text / Main Essay Topic</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., What is the main idea of the passage? or Discuss the pros and cons of technology." {...field} />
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
                        onValueChange={(value) => {
                            field.onChange(value);
                            form.reset({
                                ...form.getValues(),
                                type: value as any,
                                answer: '',
                                options: defaultOptions,
                                essayPrompts: defaultEssayPrompts
                            });
                        }}
                        value={field.value}
                        className="flex flex-wrap gap-4"
                    >
                        <FormItem className="flex items-center space-x-2 space-y-0">
                            <FormControl><RadioGroupItem value="multiple-choice" /></FormControl>
                            <FormLabel className="font-normal">Multiple Choice</FormLabel>
                        </FormItem>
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
            
            {questionType === 'multiple-choice' && (
                 <FormField
                    control={form.control}
                    name="answer"
                    render={({ field }) => (
                        <FormItem className="space-y-3">
                        <FormLabel>Options & Correct Answer</FormLabel>
                        <FormControl>
                            <RadioGroup
                            onValueChange={field.onChange}
                            value={field.value}
                            className="space-y-4"
                            >
                            {form.getValues('options')?.map((optionField, index) => {
                                const optionValue = String(index + 1);
                                return (
                                <FormItem key={optionField.id} className="flex items-center space-x-3">
                                    <FormControl>
                                        <RadioGroupItem value={optionValue} id={`option-${optionValue}`} />
                                    </FormControl>
                                    <Label htmlFor={`option-${optionValue}`} className="font-normal w-full flex items-center gap-2">
                                        <span>({optionValue})</span>
                                        <Input {...form.register(`options.${index}.text`)} placeholder={`Option ${optionValue}`} />
                                    </Label>
                                </FormItem>
                                )
                            })}
                            </RadioGroup>
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            )}

            {questionType === 'short-answer' && (
                <FormField
                    control={form.control}
                    name="answer"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Correct Answer</FormLabel>
                        <FormControl>
                            <Input placeholder="Enter the exact correct answer" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            )}

             {questionType === 'essay' && (
                <div className="space-y-4 rounded-md border p-4">
                  <Label>Essay Prompts</Label>
                  <p className="text-sm text-muted-foreground">Define up to three different prompts for the main topic. At least one is required. The student will choose one to answer.</p>
                  {fields.map((field, index) => (
                    <div key={field.id} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name={`essayPrompts.${index}.type`}
                        render={({ field }) => (
                          <FormItem className="md:col-span-1">
                            <FormLabel>Prompt {index + 1} Type</FormLabel>
                            <FormControl>
                              <Input placeholder={`e.g., For`} {...field} />
                            </FormControl>
                             <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`essayPrompts.${index}.prompt`}
                        render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>Prompt {index + 1} Text</FormLabel>
                            <FormControl>
                              <Textarea placeholder={`e.g., Argue in favor of...`} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  ))}
                   <FormField
                    control={form.control}
                    name="answer"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Model Answer / Keywords (Optional)</FormLabel>
                        <FormControl>
                            <Textarea placeholder="For evaluation guidance, enter keywords or a model answer." {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
                </div>
            )}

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
                    <Textarea placeholder="The correct answer is... or use AI generation." {...field} rows={8}/>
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

    const getCorrectOptionText = (question: Question): string => {
        if (question.type !== 'multiple-choice' || !question.options) {
            return question.answer || 'N/A';
        }
        const correctOption = question.options.find(opt => opt.id === question.answer);
        return correctOption ? `(${question.answer}) ${correctOption.text}` : `Invalid Answer ID: ${question.answer}`;
    };
    
    const getQuestionTypeLabel = (type: string) => {
        switch(type) {
            case 'multiple-choice': return 'Multiple Choice';
            case 'short-answer': return 'Short Answer';
            case 'essay': return 'Essay';
            default: return 'Unknown';
        }
    }

    return (
        <ul className="space-y-4">
        {questions.map((q) => (
            <li key={q.id} className="rounded-lg border p-4">
            <div className="flex justify-between items-start">
                <div className="flex-1">
                    <p className="font-semibold">{q.order}. {q.text}</p>
                    <p className="text-sm text-blue-500 font-mono mt-1">[{getQuestionTypeLabel(q.type)}]</p>
                    {q.type !== 'essay' && (
                        <p className="text-sm text-green-600 mt-1 truncate">
                            Answer: {getCorrectOptionText(q)}
                        </p>
                    )}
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

export default function ManageReadingQuestionsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingQuestion, setEditingQuestion] = useState<Question | null | undefined>(undefined); // undefined: list, null: new, Question: edit
  const { toast } = useToast();
  const { withLoading } = useLoading();

  const isAdmin = user?.email?.toLowerCase() === 'admin@gmail.com';
  const questionsCollection = "levelTestQuestions";

  const fetchQuestions = useCallback(async () => {
    setIsLoading(true);
    await withLoading(async () => {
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
    });
    setIsLoading(false);
  }, [toast, withLoading]);


  useEffect(() => {
    if (!loading && !isAdmin) {
      router.replace('/dashboard');
      return;
    }
    if (isAdmin) {
      fetchQuestions();
    }
  }, [user, loading, router, isAdmin, fetchQuestions]);

  const handleSaveQuestion = async (data: QuestionFormValues, questionId?: string) => {
    await withLoading(async () => {
      const finalData: any = { ...data };
      if (data.type !== 'multiple-choice') {
        delete finalData.options;
      }
      if (data.type === 'essay') {
        finalData.essayPrompts = data.essayPrompts?.filter(p => p.type.trim() && p.prompt.trim()) || [];
        finalData.answer = data.answer || '';
      } else {
         delete finalData.essayPrompts;
      }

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
            <CardTitle>Manage Reading Test Questions</CardTitle>
            <CardDescription>Add, edit, or delete questions for the reading test.</CardDescription>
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
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="mx-auto h-8 w-8 animate-spin" />
            </div>
          ) : (
            <QuestionList 
              questions={questions}
              setEditingQuestion={setEditingQuestion}
              handleDeleteQuestion={handleDeleteQuestion}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

    

    
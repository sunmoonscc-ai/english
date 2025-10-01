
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
import { Loader2, Trash2, Edit, PlusCircle, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Translatable } from '@/components/translatable';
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
import type { Question } from '../page';

const questionFormSchema = z.object({
  text: z.string().min(1, 'Question text is required.'),
  options: z.array(z.object({
    id: z.string().min(1),
    text: z.string().min(1, 'Option text is required.'),
  })).length(4, 'There must be exactly 4 options.'),
  answer: z.string().min(1, 'An answer must be selected.'),
  explanation: z.string().min(1, 'Explanation is required.'),
  order: z.number(),
});

type QuestionFormValues = z.infer<typeof questionFormSchema>;

const QuestionForm = ({
  question,
  onSave,
  onCancel,
  isSaving,
  totalQuestions,
}: {
  question?: Question | null;
  onSave: (data: QuestionFormValues, questionId?: string) => void;
  onCancel: () => void;
  isSaving: boolean;
  totalQuestions: number;
}) => {
  const form = useForm<QuestionFormValues>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: question
      ? {
          ...question,
          options: question.options.map(opt => ({ id: opt.id, text: opt.text }))
        }
      : {
          text: '',
          options: [
            { id: 'a', text: '' },
            { id: 'b', text: '' },
            { id: 'c', text: '' },
            { id: 'd', text: '' },
          ],
          answer: '',
          explanation: '',
          order: totalQuestions + 1,
        },
  });
  
  const { fields } = useFieldArray({
    control: form.control,
    name: "options",
  });

  const onSubmit = (data: QuestionFormValues) => {
    onSave(data, question?.id);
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
              name="text"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Question Text</FormLabel>
                  <FormControl>
                    <Textarea placeholder="The company's CEO has implemented..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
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
                      {fields.map((optionField, index) => (
                        <FormField
                          key={optionField.id}
                          control={form.control}
                          name={`options.${index}.text`}
                          render={({ field: optionText }) => (
                            <FormItem className="flex items-center space-x-3">
                               <FormControl>
                                <RadioGroupItem value={optionField.id} id={optionField.id} />
                              </FormControl>
                              <Label htmlFor={optionField.id} className="font-normal w-full">
                                <Input {...optionText} placeholder={`Option ${optionField.id.toUpperCase()}`} />
                              </Label>
                            </FormItem>
                          )}
                        />
                      ))}
                    </RadioGroup>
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
                  <FormLabel>Explanation</FormLabel>
                  <FormControl>
                    <Textarea placeholder="The correct answer is..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-2">
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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


export default function ManageQuestionsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null | undefined>(undefined); // undefined: list, null: new, Question: edit
  const { toast } = useToast();

  const fetchQuestions = useCallback(async () => {
    setIsLoading(true);
    try {
      const q = query(collection(db, "levelTestQuestions"), orderBy("order"));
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
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!loading && user?.job !== 'teacher') {
      router.replace('/level-test');
      return;
    }
    if (user?.job === 'teacher') {
      fetchQuestions();
    }
  }, [user, loading, router, fetchQuestions]);

  const handleSaveQuestion = async (data: QuestionFormValues, questionId?: string) => {
    setIsSaving(true);
    try {
      if (questionId) {
        // Update existing question
        const questionDocRef = doc(db, "levelTestQuestions", questionId);
        await updateDoc(questionDocRef, data as any);
        toast({ title: "Success", description: "Question updated successfully." });
      } else {
        // Add new question
        await addDoc(collection(db, "levelTestQuestions"), data);
        toast({ title: "Success", description: "Question added successfully." });
      }
      setEditingQuestion(undefined);
      fetchQuestions();
    } catch (error) {
      console.error("Error saving question:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not save the question."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    try {
      await deleteDoc(doc(db, "levelTestQuestions", questionId));
      toast({ title: "Success", description: "Question deleted successfully." });
      fetchQuestions();
    } catch (error) {
      console.error("Error deleting question:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not delete the question."
      });
    }
  };


  if (loading || user?.job !== 'teacher') {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (editingQuestion !== undefined) {
    return (
      <div className="container mx-auto p-4 md:p-8">
        <QuestionForm
          question={editingQuestion}
          onSave={handleSaveQuestion}
          onCancel={() => setEditingQuestion(undefined)}
          isSaving={isSaving}
          totalQuestions={questions.length}
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
      <Card>
        <CardHeader className="flex flex-row justify-between items-center">
          <div>
            <CardTitle><Translatable>Manage Level Test Questions</Translatable></CardTitle>
            <CardDescription><Translatable>Add, edit, or delete reading test questions.</Translatable></CardDescription>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => router.push('/level-test')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              <Translatable>Back to Results</Translatable>
            </Button>
            <Button onClick={() => setEditingQuestion(null)}>
              <PlusCircle className="mr-2 h-4 w-4" />
              <Translatable>Add Question</Translatable>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Loader2 className="mx-auto h-8 w-8 animate-spin" />
          ) : (
            <ul className="space-y-4">
              {questions.map((q, index) => (
                <li key={q.id} className="rounded-lg border p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <p className="font-semibold">{q.order}. <Translatable>{q.text}</Translatable></p>
                      <p className="text-sm text-green-600 mt-1">
                        <Translatable>Correct Answer</Translatable>: ({q.answer.toUpperCase()})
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
                <p className="text-center text-muted-foreground"><Translatable>No questions found. Add one to get started!</Translatable></p>
              )}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

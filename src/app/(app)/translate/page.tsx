"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { translateLessonContent } from "@/ai/flows/translate-lesson-content";
import { languages } from "@/lib/languages";
import { Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  lessonContent: z.string().min(10, {
    message: "Content must be at least 10 characters.",
  }),
  targetLanguage: z.string({
    required_error: "Please select a language.",
  }),
});

export default function TranslatePage() {
  const [translatedContent, setTranslatedContent] = useState("");
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      lessonContent: "",
      targetLanguage: "Korean",
    },
  });

  const { isSubmitting } = form.formState;

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      setTranslatedContent("");
      const result = await translateLessonContent(values);
      if (result.translatedContent) {
        setTranslatedContent(result.translatedContent);
      } else {
        throw new Error("Translation failed to produce content.");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Translation Error",
        description: "Failed to translate content. Please try again.",
      });
    }
  }

  return (
    <div className="container mx-auto p-4 md:p-8">
       <h1 className="text-3xl font-bold tracking-tight mb-8">Content Translator</h1>
       <div className="grid gap-8 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Translate Content</CardTitle>
            <CardDescription>
              Enter text and select a language to translate.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="lessonContent"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Content to Translate</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Type or paste your lesson content here..."
                          className="min-h-[200px] resize-y"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="targetLanguage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Target Language</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a language" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {languages.map((lang) => (
                            <SelectItem key={lang.value} value={lang.value}>
                              {lang.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-4 w-4" />
                  )}
                  Translate with AI
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Translated Result</CardTitle>
            <CardDescription>
              The translated content will appear below.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-grow">
            {isSubmitting ? (
               <div className="flex h-full items-center justify-center rounded-md border border-dashed">
                 <div className="text-center text-muted-foreground">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin" />
                    <p className="mt-2">Translating...</p>
                 </div>
               </div>
            ) : translatedContent ? (
              <Textarea
                readOnly
                value={translatedContent}
                className="h-full min-h-[200px] flex-grow resize-none"
              />
            ) : (
              <div className="flex h-full items-center justify-center rounded-md border border-dashed">
                <div className="text-center text-muted-foreground">
                  <p>Translation will show here.</p>
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <p className="text-xs text-muted-foreground">Powered by Genkit AI.</p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

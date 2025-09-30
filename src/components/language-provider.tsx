
"use client";

import { translateLessonContent } from "@/ai/flows/translate-lesson-content";
import React, { createContext, useState, ReactNode, useCallback, useMemo } from "react";

interface LanguageContextType {
  language: string;
  setLanguage: (language: string) => void;
  getTranslation: (text: string) => Promise<string>;
  translations: Record<string, string>;
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<string>("en");
  const [translations, setTranslations] = useState<Record<string, string>>({});

  const getTranslation = useCallback(async (text: string): Promise<string> => {
    if (language === 'en') return text;

    const cacheKey = `${language}:${text}`;
    if (translations[cacheKey]) {
      return translations[cacheKey];
    }

    try {
        let targetLanguage: string;
        if (language === 'ko') targetLanguage = 'Korean';
        else if (language === 'ja') targetLanguage = 'Japanese';
        else if (language === 'zh') targetLanguage = 'Chinese';
        else return text;

      const result = await translateLessonContent({
        lessonContent: text,
        targetLanguage: targetLanguage,
      });

      if (result.translatedContent) {
        setTranslations(prev => ({...prev, [cacheKey]: result.translatedContent}));
        return result.translatedContent;
      }
    } catch (error) {
      console.error("Translation error:", error);
    }
    return text; // return original text on error
  }, [language, translations]);
  
  const value = useMemo(() => ({ language, setLanguage, getTranslation, translations }), [language, getTranslation, translations]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

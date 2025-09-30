
"use client";

import { translateLessonContent } from "@/ai/flows/translate-lesson-content";
import React, { createContext, useState, ReactNode, useCallback, useMemo } from "react";

interface LanguageContextType {
  language: string;
  setLanguage: (language: string) => void;
  getTranslation: (text: string, force?: boolean) => Promise<string>;
  translations: Record<string, string>;
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguage] = useState<string>("en");
  const [translations, setTranslations] = useState<Record<string, string>>({});

  const getTranslation = useCallback(async (text: string, force: boolean = false): Promise<string> => {
    if (language === 'en') return text;

    const cacheKey = `${language}:${text}`;
    if (translations[cacheKey] && !force) {
      return translations[cacheKey];
    }
    
    // For batch requests, we don't check cache for the combined string
    if (text.includes('\n<br/>\n') && !force) return text;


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
        // If it was a batch translation, split and cache individually
        if (text.includes('\n<br/>\n')) {
            const originalTexts = text.split('\n<br/>\n');
            const translatedTexts = result.translatedContent.split('\n<br/>\n');
            
            const newTranslations: Record<string, string> = {};
            originalTexts.forEach((original, index) => {
                const individualCacheKey = `${language}:${original}`;
                newTranslations[individualCacheKey] = translatedTexts[index] || original;
            });

            setTranslations(prev => ({...prev, ...newTranslations}));
            // For batch, we don't return a single string, the Translatable component will pick up from the map
            return result.translatedContent;
        } else {
            // Single translation
            setTranslations(prev => ({...prev, [cacheKey]: result.translatedContent}));
            return result.translatedContent;
        }
      }
    } catch (error) {
      console.error("Translation error:", error);
    }
    return text; // return original text on error
  }, [language, translations]);
  
  const value = useMemo(() => ({ language, setLanguage, getTranslation, translations }), [language, setLanguage, getTranslation, translations]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

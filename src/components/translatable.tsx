
"use client";

import { useLanguage } from "@/hooks/use-language";
import React, { useEffect, useState, useMemo } from "react";

type TranslatableProps = {
  children: string;
  as?: React.ElementType;
  className?: string;
};

// Batching logic
let textToTranslateBatch: string[] = [];
let batchTimeout: NodeJS.Timeout | null = null;

export const Translatable: React.FC<TranslatableProps> = ({ children, as: Component = "span", ...props }) => {
  const { language, getTranslation, translations } = useLanguage();
  const [translatedText, setTranslatedText] = useState(children);

  // Use memoization to avoid re-calculating cache key on every render
  const cacheKey = useMemo(() => `${language}:${children}`, [language, children]);

  useEffect(() => {
    // If text is empty, in English, or already translated, do nothing.
    if (!children || language === "en") {
      setTranslatedText(children);
      return;
    }
    
    if (translations[cacheKey]) {
      setTranslatedText(translations[cacheKey]);
      return;
    }

    const processBatch = async () => {
      // Create a copy and clear the global batch
      const currentBatch = [...new Set(textToTranslateBatch)];
      textToTranslateBatch = [];
      
      try {
        // Join with a unique separator to handle multiple texts in one API call
        const combinedText = currentBatch.join("\n<br/>\n");
        const translationResult = await getTranslation(combinedText, true); // force fetch
        
        // The getTranslation function now should handle splitting and caching
      } catch (error) {
        console.error("Batch translation failed:", error);
      }
    };
    
    // Add current text to batch if not already there
    if (!textToTranslateBatch.includes(children)) {
        textToTranslateBatch.push(children);
    }

    // Clear existing timer
    if (batchTimeout) {
      clearTimeout(batchTimeout);
    }

    // Set a new timer to process the batch after a short delay
    batchTimeout = setTimeout(processBatch, 100);

  }, [children, language, getTranslation, cacheKey, translations]);

  // Update local state when the global translations map gets updated
  useEffect(() => {
    if (translations[cacheKey]) {
      setTranslatedText(translations[cacheKey]);
    } else if (language === "en") {
        setTranslatedText(children);
    }
  }, [translations, cacheKey, children, language]);

  if (language === 'en' || !translatedText || translatedText === children) {
    return <Component {...props}>{children}</Component>;
  }

  return (
    <Component {...props}>
      {children}
      <div className="text-xs opacity-80">{translatedText}</div>
    </Component>
  );
};

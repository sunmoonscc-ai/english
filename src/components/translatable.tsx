"use client";

import { useLanguage } from "@/hooks/use-language";
import React, { useEffect, useState } from "react";

type TranslatableProps = {
  children: string;
  as?: React.ElementType;
  className?: string;
};

export const Translatable: React.FC<TranslatableProps> = ({ children, as: Component = "span", ...props }) => {
  const { language, getTranslation } = useLanguage();
  const [translatedText, setTranslatedText] = useState(children);

  useEffect(() => {
    if (language !== "en" && children) {
      getTranslation(children).then(setTranslatedText);
    } else {
      setTranslatedText(children);
    }
  }, [children, language, getTranslation]);
  
  if (language === 'en' || translatedText === children) {
    return <Component {...props}>{children}</Component>;
  }

  return (
    <Component {...props}>
      {children}
      <div className="text-xs opacity-80">{translatedText}</div>
    </Component>
  );
};

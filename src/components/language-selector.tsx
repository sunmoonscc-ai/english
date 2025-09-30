
"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";

const languages = [
  { code: "en", name: "English", flag: "US" },
  { code: "ko", name: "Korean", flag: "KR" },
  { code: "ja", name: "Japanese", flag: "JP" },
  { code: "zh", name: "Chinese", flag: "CN" },
];

export function LanguageSelector() {
  const { language, setLanguage } = useLanguage();

  const selectedLanguage = languages.find((l) => l.code === language) || languages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="font-bold border-primary hover:bg-secondary">
          {selectedLanguage.flag}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {languages.map((lang) => (
          <DropdownMenuItem key={lang.code} onSelect={() => setLanguage(lang.code)}>
            <span>{lang.name}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

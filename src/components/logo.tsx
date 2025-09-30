import Link from 'next/link';
import { cn } from '@/lib/utils';
import { LanguageSelector } from './language-selector';

export function Logo({ className }: { className?: string }) {
  return (
    <div className="flex items-center gap-2">
      <LanguageSelector />
      <Link href="/" className={cn("text-2xl font-bold text-primary font-headline tracking-tight", className)}>
        EduSim English
      </Link>
    </div>
  );
}

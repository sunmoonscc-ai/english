import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth-provider';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { LanguageProvider } from '@/components/language-provider';
import { LoadingProvider } from '@/components/loading-provider';
import { GlobalLoader } from '@/components/global-loader';

export const metadata: Metadata = {
  title: 'EduSim English',
  description: 'AI-Powered English Learning Platform',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:wght@400;700&family=Noto+Color+Emoji&display=swap" rel="stylesheet" />
      </head>
      <body className={cn("font-body antialiased", "min-h-screen bg-background font-sans")}>
        <AuthProvider>
          <LanguageProvider>
            <LoadingProvider>
              <GlobalLoader />
              {children}
              <Toaster />
            </LoadingProvider>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

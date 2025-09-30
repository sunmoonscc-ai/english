

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm text-center">
        <div className="mb-8 flex justify-center">
            <h1 className="text-2xl font-bold text-primary font-headline tracking-tight">EduSim English</h1>
        </div>
        {children}
      </div>
    </div>
  );
}

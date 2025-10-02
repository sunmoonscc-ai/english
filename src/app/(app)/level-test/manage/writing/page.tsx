
"use client";

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function DeprecatedPage() {
    const router = useRouter();

    useEffect(() => {
        const timer = setTimeout(() => {
            router.replace('/level-test/manage');
        }, 3000);
        return () => clearTimeout(timer);
    }, [router]);

    return (
        <div className="container mx-auto p-4 md:p-8">
            <Card className="text-center">
                <CardHeader>
                    <CardTitle>Page Not In Use</CardTitle>
                    <CardDescription>This page is no longer in use.</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground">All question management is now handled in a unified page.</p>
                    <p className="text-muted-foreground mt-2">You will be redirected shortly.</p>
                    <Button className="mt-4" onClick={() => router.replace('/level-test/manage/reading')}>
                        Go to Question Management
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
}


"use client";

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function DeprecatedWritingTestPage() {
    const router = useRouter();

    useEffect(() => {
        const timer = setTimeout(() => {
            router.replace('/level-test');
        }, 3000);
        return () => clearTimeout(timer);
    }, [router]);

    return (
        <div className="container mx-auto p-4 md:p-8">
            <Card className="text-center">
                <CardHeader>
                    <CardTitle>Test Not Available</CardTitle>
                    <CardDescription>This test is now part of the main Level Test.</CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-muted-foreground">All questions have been merged into a single, unified Level Test.</p>
                    <p className="text-muted-foreground mt-2">You will be redirected shortly.</p>
                    <Button className="mt-4" onClick={() => router.replace('/level-test')}>
                        Go to Level Tests
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
}

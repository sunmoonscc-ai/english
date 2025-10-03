
"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

// This is a redirect page.
export default function RolePlayReportPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const historyId = searchParams.get('historyId');
    const studentId = searchParams.get('studentId');
    const from = searchParams.get('from');

    useEffect(() => {
        let path = '/learning/tests/role-play/writing/report';
        const params = new URLSearchParams();
        if (historyId) params.set('historyId', historyId);
        if (studentId) params.set('studentId', studentId);
        if (from) params.set('from', from);

        const queryString = params.toString();
        if (queryString) {
            path += `?${queryString}`;
        }
        
        router.replace(path);
    }, [router, historyId, studentId, from]);

    return null;
}

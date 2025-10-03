
"use client";

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// This is a redirect page.
// The user is redirected to the writing role-play as a default.
// This page can be used in the future to let the user choose between writing and speaking.
export default function RolePlayPage() {
    const router = useRouter();
    useEffect(() => {
        router.replace('/learning/tests/role-play/writing');
    }, [router]);
    return null;
}

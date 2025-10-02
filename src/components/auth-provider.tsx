
"use client";

import React, { createContext, useState, useEffect, ReactNode, useCallback } from "react";
import { User as FirebaseUser, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, Timestamp, collection, query, limit, getDocs, orderBy } from "firebase/firestore";

export interface RetakeRequest {
  status: 'none' | 'pending' | 'approved' | 'declined';
  date: Timestamp;
}

export interface User extends FirebaseUser {
  job?: string;
  level?: string;
  levelTest?: {
    answers: Record<string, string>;
    date: Date | Timestamp;
    score: number;
    level: string;
  };
  retakeRequests?: {
    reading?: RetakeRequest;
    writing?: RetakeRequest;
  };
  writingScore?: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const fetchFullUserData = async (firebaseUser: FirebaseUser): Promise<User> => {
    let fullUser: User = { ...firebaseUser };
    try {
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
            const data = userDoc.data();
            fullUser = {
                ...fullUser,
                job: data.job,
                level: data.level,
                levelTest: data.levelTest,
                retakeRequests: data.retakeRequests,
                writingScore: data.writingScore,
            };
        }
        
        // If writingScore is not on the main user doc, check the latest test submission.
        if (fullUser.writingScore === undefined) {
            const writingTestsQuery = query(collection(db, `users/${firebaseUser.uid}/writingTests`), orderBy('date', 'desc'), limit(1));
            const writingTestsSnapshot = await getDocs(writingTestsQuery);
             if (!writingTestsSnapshot.empty) {
                const latestSubmission = writingTestsSnapshot.docs[0].data();
                if(latestSubmission.assessment && typeof latestSubmission.assessment.overallScore === 'number') {
                    fullUser.writingScore = latestSubmission.assessment.overallScore;
                }
             }
        }

    } catch (error) {
        console.error("Error fetching user data from Firestore:", error);
    }
    
    return fullUser;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const handleAuthStateChanged = useCallback(async (firebaseUser: FirebaseUser | null) => {
    if (firebaseUser) {
      const fullUser = await fetchFullUserData(firebaseUser);
      setUser(fullUser);
    } else {
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, handleAuthStateChanged);
    return () => unsubscribe();
  }, [handleAuthStateChanged]);

  const signOut = async () => {
    await auth.signOut();
    setUser(null);
  };

  const reloadUser = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      setLoading(true);
      await currentUser.reload(); // Get latest from Auth
      const fullUser = await fetchFullUserData(currentUser);
      setUser(fullUser);
      setLoading(false);
    }
  }, []);


  const value = { user, loading, signOut, reloadUser };

  return (
    <AuthContext.Provider value={value}>
      {loading ? null : children}
    </AuthContext.Provider>
  );
};

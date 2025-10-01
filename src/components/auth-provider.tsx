
"use client";

import React, { createContext, useState, useEffect, ReactNode, useCallback } from "react";
import { User as FirebaseUser, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, Timestamp } from "firebase/firestore";

export interface User extends FirebaseUser {
  job?: string;
  level?: string | null;
  levelTest?: {
    answers: Record<string, string>;
    date: Date | Timestamp;
    score?: number;
  } | null;
  rolePlays?: any[] | null;
  retakeRequestStatus?: 'none' | 'pending' | 'approved' | 'declined';
  retakeRequestDate?: Timestamp;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const fetchFullUserData = async (firebaseUser: FirebaseUser): Promise<User | null> => {
    try {
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
            const data = userDoc.data();
            const fullUser: User = {
                ...firebaseUser,
                job: data.job,
                level: data.level,
                levelTest: data.levelTest,
                rolePlays: data.rolePlays,
                retakeRequestStatus: data.retakeRequestStatus,
                retakeRequestDate: data.retakeRequestDate,
            };
            return fullUser;
        } else {
             // This can happen on signup if Firestore write is slightly delayed.
            return null;
        }
    } catch (error) {
        console.error("Error fetching user data from Firestore:", error);
        return firebaseUser; // Fallback to basic user
    }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setLoading(true);
        let fullUser = await fetchFullUserData(firebaseUser);
        
        // Retry logic for signup race condition
        let retries = 0;
        while (fullUser === null && retries < 5) {
            await new Promise(resolve => setTimeout(resolve, 50 * (retries + 1)));
            fullUser = await fetchFullUserData(firebaseUser);
            retries++;
        }

        setUser(fullUser || firebaseUser); // Use full user or fallback to firebase user
        setLoading(false);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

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
      setUser(fullUser || currentUser);
      setLoading(false);
    }
  }, []);


  const value = { user, loading, signOut, reloadUser };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

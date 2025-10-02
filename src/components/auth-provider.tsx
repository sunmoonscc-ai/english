
"use client";

import React, { createContext, useState, useEffect, ReactNode, useCallback } from "react";
import { User as FirebaseUser, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, Timestamp } from "firebase/firestore";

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
  }
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const fetchFullUserData = async (firebaseUser: FirebaseUser): Promise<User> => {
    try {
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
            const data = userDoc.data();
            // Combine Firebase Auth user data with Firestore data
            const fullUser: User = {
                ...firebaseUser,
                job: data.job,
                level: data.level,
                levelTest: data.levelTest,
                retakeRequests: data.retakeRequests,
            };
            return fullUser;
        }
    } catch (error) {
        console.error("Error fetching user data from Firestore:", error);
    }
    // If Firestore data doesn't exist or fails, return the basic Firebase user
    return firebaseUser as User;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const handleAuthStateChanged = useCallback(async (firebaseUser: FirebaseUser | null) => {
    if (firebaseUser) {
      setLoading(true);
      const fullUser = await fetchFullUserData(firebaseUser);
      setUser(fullUser);
      setLoading(false);
    } else {
      setUser(null);
      setLoading(false);
    }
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
      {children}
    </AuthContext.Provider>
  );
};

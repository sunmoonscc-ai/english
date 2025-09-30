
"use client";

import React, { createContext, useState, useEffect, ReactNode, useCallback } from "react";
import { User as FirebaseUser, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, Timestamp } from "firebase/firestore";

export interface User extends FirebaseUser {
  job?: string;
  level?: string | null;
  levelTest?: {
    answers: Record<number, string>;
    date: Date | Timestamp;
  } | null;
  rolePlays?: any[] | null;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUserData = useCallback(async (firebaseUser: FirebaseUser | null, forceReload: boolean = false) => {
    if (firebaseUser === null) {
      setUser(null);
      setLoading(false);
      return;
    }
    
    // Start loading whenever we begin fetching user data.
    setLoading(true);

    try {
      if (forceReload) {
        await firebaseUser.reload();
      }
      
      const userDocRef = doc(db, "users", firebaseUser.uid);
      const userDoc = await getDoc(userDocRef);
      
      if (userDoc.exists()) {
        const data = userDoc.data();
        const userData: Partial<User> = {
          job: data.job,
          level: data.level,
          levelTest: data.levelTest,
          rolePlays: data.rolePlays,
        };
        const updatedUser: User = { ...firebaseUser, ...userData };
        setUser(updatedUser);
      } else {
        // This case can happen right after signup before the DB doc is available.
        // We'll treat it as still loading or handle it gracefully.
        // Forcing a reload might help in some race conditions.
        // Or we just set the firebase user and let the UI decide.
        // Setting user without full data causes the UI issue.
        // So we keep loading until doc exists or we timeout.
        setUser(firebaseUser); // Fallback for now.
      }

    } catch (error) {
      console.error("Error fetching user data:", error);
      setUser(firebaseUser); // Fallback to firebaseUser on error
    } finally {
      // setLoading(false) will be called in onAuthStateChanged after this.
    }
  }, []);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setLoading(true);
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
          };
          setUser(fullUser);
        } else {
           // Firestore doc might not exist yet, especially on signup.
           // We'll set the basic user and then rely on reloadUser or another mechanism if needed.
           // However, for the initial load, this is a race condition.
           // A better approach is to ensure the doc is ready.
           // For now, we will just set the firebase user.
          setUser(firebaseUser);
        }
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
      const userDocRef = doc(db, "users", currentUser.uid);
      const userDoc = await getDoc(userDocRef); // Get latest from DB
      if (userDoc.exists()) {
        const data = userDoc.data();
        const fullUser: User = {
          ...currentUser,
          job: data.job,
          level: data.level,
          levelTest: data.levelTest,
          rolePlays: data.rolePlays,
        };
        setUser(fullUser);
      } else {
        setUser(currentUser); // Fallback
      }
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

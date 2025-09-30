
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

  const fetchUserData = useCallback(async (firebaseUser: FirebaseUser | null) => {
    if (!firebaseUser) {
      setUser(null);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      const userDocRef = doc(db, "users", firebaseUser.uid);
      const userDoc = await getDoc(userDocRef);
      
      let userData: Partial<User> = {};
      if (userDoc.exists()) {
        const data = userDoc.data();
        userData.job = data?.job;
        userData.level = data?.level;
        userData.levelTest = data?.levelTest;
        userData.rolePlays = data?.rolePlays;
      }
      
      setUser({ ...firebaseUser, ...userData });
    } catch (error) {
      console.error("Error fetching user data:", error);
      setUser(firebaseUser); // Fallback to firebaseUser
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      fetchUserData(firebaseUser);
    });

    return () => unsubscribe();
  }, [fetchUserData]);

  const signOut = async () => {
    await auth.signOut();
    setUser(null);
  };

  const reloadUser = useCallback(async () => {
    await auth.currentUser?.reload();
    fetchUserData(auth.currentUser);
  }, [fetchUserData]);


  const value = { user, loading, signOut, reloadUser };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

    
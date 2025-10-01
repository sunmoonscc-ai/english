
"use client";

import React, { createContext, useState, ReactNode, useCallback, useMemo } from "react";

const MIN_LOADING_TIME_MS = 2000;

interface LoadingContextType {
  isLoading: boolean;
  loadingMessage: string;
  withLoading: <T>(task: () => Promise<T>, message?: string) => Promise<T>;
}

export const LoadingContext = createContext<LoadingContextType | undefined>(undefined);

export const LoadingProvider = ({ children }: { children: ReactNode }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Loading...");

  const withLoading = useCallback(async <T>(task: () => Promise<T>, message = "Loading..."): Promise<T> => {
    const startTime = Date.now();
    setLoadingMessage(message);
    setIsLoading(true);

    try {
      return await task();
    } finally {
      const elapsedTime = Date.now() - startTime;
      const remainingTime = MIN_LOADING_TIME_MS - elapsedTime;

      if (remainingTime > 0) {
        await new Promise(resolve => setTimeout(resolve, remainingTime));
      }
      setIsLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({ isLoading, loadingMessage, withLoading }),
    [isLoading, loadingMessage, withLoading]
  );

  return (
    <LoadingContext.Provider value={value}>
      {children}
    </LoadingContext.Provider>
  );
};

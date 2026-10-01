import { useCallback, useEffect, useRef, useState } from "react";

interface MilestoneData {
  completedAt: string;
  tipDismissed: boolean;
}

type OnboardingData = Record<string, MilestoneData>;

export interface UseOnboardingReturn {
  isLoaded: boolean;
  has: (milestone: string) => boolean;
  complete: (milestone: string) => void;
  isTipVisible: (milestone: string) => boolean;
  dismissTip: (milestone: string) => void;
}

const STORAGE_KEY = "jeqqi.onboarding";

export function useOnboarding(): UseOnboardingReturn {
  const [data, setData] = useState<OnboardingData>({});
  const [isLoaded, setIsLoaded] = useState(false);

  const saveTimeoutRef = useRef<number | null>(null);
  const dataRef = useRef<OnboardingData>({});

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (stored) {
        const parsed = JSON.parse(stored) as OnboardingData;
        setData(parsed);
        dataRef.current = parsed;
      }
    } catch (error) {
      console.warn("Failed to load local onboarding data:", error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current !== null) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const persist = useCallback((newData: OnboardingData) => {
    if (saveTimeoutRef.current !== null) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(newData),
        );
      } catch (error) {
        console.warn("Failed to save local onboarding data:", error);
      }

      saveTimeoutRef.current = null;
    }, 300);
  }, []);

  const has = useCallback(
    (milestone: string) => {
      return !!data[milestone]?.completedAt;
    },
    [data],
  );

  const complete = useCallback(
    (milestone: string) => {
      if (dataRef.current[milestone]?.completedAt) {
        return;
      }

      const newData: OnboardingData = {
        ...dataRef.current,
        [milestone]: {
          completedAt: new Date().toISOString(),
          tipDismissed: false,
        },
      };

      setData(newData);
      dataRef.current = newData;
      persist(newData);
    },
    [persist],
  );

  const isTipVisible = useCallback(
    (milestone: string) => {
      const milestoneData = data[milestone];

      return !!milestoneData?.completedAt &&
        !milestoneData.tipDismissed;
    },
    [data],
  );

  const dismissTip = useCallback(
    (milestone: string) => {
      const milestoneData = dataRef.current[milestone];

      if (!milestoneData) {
        return;
      }

      const newData: OnboardingData = {
        ...dataRef.current,
        [milestone]: {
          ...milestoneData,
          tipDismissed: true,
        },
      };

      setData(newData);
      dataRef.current = newData;
      persist(newData);
    },
    [persist],
  );

  return {
    isLoaded,
    has,
    complete,
    isTipVisible,
    dismissTip,
  };
}
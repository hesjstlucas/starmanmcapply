"use client";

import * as React from "react";

/**
 * Shared theme state. Reads the class that the layout's inline script set, so
 * there is no flash and every toggle across the app stays in sync.
 */
export function useTheme(): [boolean | null, () => void] {
  const [isLight, setIsLight] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    setIsLight(document.documentElement.classList.contains("light"));
  }, []);

  const toggle = React.useCallback(() => {
    setIsLight((prev) => {
      const next = !(prev ?? false);
      document.documentElement.classList.toggle("light", next);
      try {
        localStorage.setItem("theme", next ? "light" : "dark");
      } catch {
        // private mode — theme resets next load, no harm
      }
      return next;
    });
  }, []);

  return [isLight, toggle];
}

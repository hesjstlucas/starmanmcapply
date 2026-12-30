"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/use-theme";

export function ThemeToggle() {
  const [isLight, toggle] = useTheme();
  // Render a same-size placeholder until mounted so the footer row never shifts.
  if (isLight === null) {
    return <span aria-hidden className="inline-block h-8 w-8" />;
  }
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
      {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </Button>
  );
}

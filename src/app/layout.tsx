import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { getSiteSettings } from "@/lib/settings";
import { db } from "@/lib/db";

export async function generateMetadata(): Promise<Metadata> {
  let siteName = "Applications";
  try {
    const site = await getSiteSettings();
    siteName = site.siteName;
  } catch {
    // DB not migrated yet, fall back to the neutral default.
  }
  return {
    title: { default: siteName, template: `%s · ${siteName}` },
    description: "Staff applications, done properly.",
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let defaultTheme: "dark" | "light" = "dark";
  let accent = "235 76% 64%";
  try {
    const site = await getSiteSettings();
    defaultTheme = site.defaultTheme;
    // Convert stored hex to HSL components for the CSS variable.
    accent = hexToHslComponents(site.accentColor);
  } catch {
    // Fresh install: defaults hold.
  }

  const themeScript = `
    (function() {
      try {
        var stored = localStorage.getItem("theme");
        var theme = stored || "${defaultTheme}";
        document.documentElement.classList.toggle("light", theme === "light");
      } catch (e) {}
    })();
  `;

  return (
    <html lang="en" className={defaultTheme === "light" ? "light" : ""} suppressHydrationWarning>
      <head>
        <style>{`:root { --accent: ${accent}; }`}</style>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${GeistSans.variable} ${GeistMono.variable} font-sans min-h-screen`}>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

/** #rrggbb -> "h s% l%" components for the hsl(var(--accent)) pattern. */
function hexToHslComponents(hex: string): string {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return "235 76% 64%";
  const r = parseInt(m[1].slice(0, 2), 16) / 255;
  const g = parseInt(m[1].slice(2, 4), 16) / 255;
  const b = parseInt(m[1].slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

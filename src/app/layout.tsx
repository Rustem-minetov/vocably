import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ThemePreference } from "@/components/ThemeProvider";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "vocably — Calm English Vocabulary Practice",
  description:
    "A minimalist, keyboard-first English vocabulary trainer for Russian-speaking learners.",
};

// Runs synchronously before hydration to avoid light/dark flash
const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('vocab_theme');
    var pref = (stored === 'light' || stored === 'dark' || stored === 'system') ? stored : 'system';
    var resolved = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : pref;
    document.documentElement.setAttribute('data-theme', resolved);
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialTheme: ThemePreference | undefined;
  try {
    const session = await auth();
    if (session?.user?.id) {
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { theme: true },
      });
      if (
        user?.theme === "light" ||
        user?.theme === "dark" ||
        user?.theme === "system"
      ) {
        initialTheme = user.theme;
      }
    }
  } catch {
    // DB may not be initialized yet during static builds
  }

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${sourceSerif.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-bg text-text">
        <Providers initialTheme={initialTheme}>{children}</Providers>
      </body>
    </html>
  );
}

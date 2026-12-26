import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Variable, with the optical size axis: the drawing gets its character only at large sizes.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: { default: "LendLoop", template: "%s | LendLoop" },
  description:
    "A tool board for your neighborhood. Borrow what you need, lend what you don’t.",
};

/** The two values of `--background`. The bar of the browser cannot read a CSS variable. */
const PAGE_COLOR = { light: "#e0e3e8", dark: "#0b131f" };

export const viewport: Viewport = {
  // On Android the keyboard then makes the page smaller, so it does not cover the buttons of a dialog.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: PAGE_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: PAGE_COLOR.dark },
  ],
};

/** Runs before the first paint, so a stored theme does not flash. `ThemeToggle` stores it.
 * React would take over a tag that equals one of its own and remove it with the next page. The empty `property` prevents that. */
const STORED_THEME = `try{const t=localStorage.getItem("theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;const m=document.createElement("meta");m.id=m.name="theme-color";m.content=${JSON.stringify(PAGE_COLOR)}[t];m.setAttribute("property","");document.head.prepend(m)}}catch{}`;

const appearance = {
  variables: {
    colorPrimary: "var(--foreground)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorBackground: "var(--card)",
    colorForeground: "var(--foreground)",
    colorMuted: "var(--fill)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--card)",
    colorInputForeground: "var(--foreground)",
    colorBorder: "var(--input)",
    colorRing: "var(--brand)",
    colorDanger: "var(--destructive)",
    borderRadius: "0.5rem",
  },
  // Clerk fades colorBorder too far for field edges and badge text, and its controls are small on touch.
  // Important, because the styles of Clerk are not in a cascade layer and win over plain utilities.
  elements: {
    formFieldInput:
      "border! border-input! pointer-coarse:min-h-11! pointer-coarse:text-base!",
    socialButtonsBlockButton: "border! border-input! pointer-coarse:min-h-11!",
    formButtonPrimary: "pointer-coarse:min-h-11!",
    modalCloseButton: "pointer-coarse:min-h-11! pointer-coarse:min-w-11!",
    badge: "text-muted-foreground!",
    modalBackdrop: "bg-scrim!",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${bricolage.variable} antialiased`}
      // The script below adds the theme before React starts.
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: STORED_THEME }}
          // A browser extension can add its own script first, and React compares that one with this.
          suppressHydrationWarning
        />
      </head>
      <body>
        <ClerkProvider appearance={appearance}>{children}</ClerkProvider>
      </body>
    </html>
  );
}

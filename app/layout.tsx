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
    "A tool board for your neighborhood. Borrow what you need, lend what you don't.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e0e3e8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b131f" },
  ],
};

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
    >
      <body>
        <ClerkProvider appearance={appearance}>{children}</ClerkProvider>
      </body>
    </html>
  );
}

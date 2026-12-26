import { Toaster } from "sonner";
import { ConvexClientProvider } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";

const toastColors = {
  "--normal-bg": "var(--card)",
  "--normal-text": "var(--foreground)",
  "--normal-border": "var(--input)",
} as React.CSSProperties;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConvexClientProvider>
      <SiteHeader />
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-page px-4 py-8 outline-none sm:px-6"
      >
        {children}
      </main>
      <Toaster
        theme="system"
        className="[view-transition-name:toaster]"
        style={toastColors}
        toastOptions={{
          style: { boxShadow: "none" },
          // Sonner shows the focus only with a shadow. Important, because its styles are not in a cascade layer.
          className:
            "focus-visible:outline-2! focus-visible:outline-offset-2! focus-visible:outline-ring!",
        }}
      />
    </ConvexClientProvider>
  );
}

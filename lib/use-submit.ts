import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "./format";

/** Runs one mutation at a time. `submit` returns true on success and shows the toast. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(run: () => Promise<unknown>, doneMessage: string) {
    const button = document.activeElement;
    setPending(true);
    setError(undefined);
    try {
      await run();
      toast.success(doneMessage);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setPending(false);
      // Late enough for a closing dialog to give the focus back first.
      setTimeout(() => restoreFocus(button), 100);
    }
  }

  return { pending, error, submit, clearError: () => setError(undefined) };
}

/** A disabled or removed button drops the focus to the body, which would send a keyboard user to the page top. */
function restoreFocus(button: Element | null) {
  if (document.activeElement && document.activeElement !== document.body) return;
  if (button instanceof HTMLElement && button.isConnected) button.focus();
  if (document.activeElement === document.body) document.getElementById("main")?.focus({ preventScroll: true });
}

import { Button } from "./ui/button";

type Props = React.ComponentProps<typeof Button> & {
  pending: boolean;
  /** Shown while the action runs. */
  pendingLabel?: string;
};

/** Holds both labels in one place, so the button and its neighbors stay where they are when the text changes. */
export function PendingButton({
  pending,
  pendingLabel = "Saving…",
  disabled,
  children,
  "aria-label": name,
  ...props
}: Props) {
  return (
    <Button
      disabled={pending || disabled}
      // A fixed name would hide the change from screen readers.
      aria-label={pending ? undefined : name}
      {...props}
    >
      <span className="grid text-center *:col-start-1 *:row-start-1">
        <span className={pending ? "invisible" : undefined}>{children}</span>
        <span className={pending ? undefined : "invisible"}>
          {pendingLabel}
        </span>
      </span>
    </Button>
  );
}

type Props = {
  /** Pass an `h1` element when the page has no other one. */
  title: React.ReactNode;
  text?: React.ReactNode;
  action?: React.ReactNode;
};

export function EmptyState({ title, text, action }: Props) {
  return (
    <div className="flex flex-col items-start gap-4">
      <div>
        <div className="font-medium">{title}</div>
        {text && <p className="max-w-[65ch] text-muted-foreground">{text}</p>}
      </div>
      {action}
    </div>
  );
}

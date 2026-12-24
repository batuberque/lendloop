type Props = {
  title: string;
  text?: string;
  action?: React.ReactNode;
};

export function EmptyState({ title, text, action }: Props) {
  return (
    <div className="flex flex-col items-start gap-4">
      <div>
        <p className="font-medium">{title}</p>
        {text && <p className="max-w-[65ch] text-muted-foreground">{text}</p>}
      </div>
      {action}
    </div>
  );
}

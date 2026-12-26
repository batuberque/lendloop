/** An error of a form or row, under the part that failed. */
export function ErrorText(props: Omit<React.ComponentProps<"p">, "className">) {
  return <p role="alert" className="text-sm text-destructive" {...props} />;
}

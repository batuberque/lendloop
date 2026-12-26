import { Slot } from "radix-ui";

/** A link outside of menus and buttons. With `asChild` it gives its look to a Next `Link`. */
export function TextLink({
  asChild = false,
  ...props
}: Omit<React.ComponentProps<"a">, "className"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "a";
  return (
    <Comp
      className="inline-flex items-center text-sm font-medium text-brand underline active:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11"
      {...props}
    />
  );
}

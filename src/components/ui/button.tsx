import * as React from "react";

export type ButtonVariant = "default" | "outline" | "secondary" | "ghost" | "destructive" | "link";
export type ButtonSize = "default" | "sm" | "lg" | "icon";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", fullWidth = false, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn("ui-button", "ui-button--" + variant, "ui-button--size-" + size, fullWidth && "ui-button--full", className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";

export { Button };
export default Button;

import { FcGoogle } from "react-icons/fc";
import { Button, type ButtonProps } from "./button";

export type GoogleLoginButtonProps = Omit<ButtonProps, "children"> & {
  label?: string;
};

export function GoogleLoginButton({
  label = "Continue with Google",
  type = "submit",
  variant = "outline",
  fullWidth = true,
  ...props
}: GoogleLoginButtonProps) {
  return (
    <Button type={type} variant={variant} fullWidth={fullWidth} {...props}>
      <FcGoogle aria-hidden="true" className="ui-google-icon" />
      <span>{label}</span>
    </Button>
  );
}

export default GoogleLoginButton;

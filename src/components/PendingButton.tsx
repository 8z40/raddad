"use client";

// A submit button that turns off while its form is being sent, so a double click submits once.
import { useFormStatus } from "react-dom";

export default function PendingButton({ children, pendingText, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} type="submit" disabled={pending || rest.disabled} aria-busy={pending || undefined}>
      {pending ? (pendingText ?? children) : children}
    </button>
  );
}

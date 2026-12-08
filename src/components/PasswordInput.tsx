"use client";

// A password field with an eye button that shows or hides what was typed.
// The wrapper is LTR like the field itself, so the button sits on the right, away from where typing starts.
import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { show: string; hide: string };

export default function PasswordInput({ show, hide, ...input }: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="pw" dir="ltr">
      <input {...input} type={visible ? "text" : "password"} dir="ltr" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" className="pw-eye" aria-label={visible ? hide : show} title={visible ? hide : show}
        aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </span>
  );
}

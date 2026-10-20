import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import { useEffect, useState } from "react";
import { getOnlineAuthStatus, requestMagicLink } from "../utils/auth.ts";
import { Input } from "./ui/index.ts";

export function LoginForm({ onClose }: { onClose?: () => void }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    getOnlineAuthStatus().then(({ emailConfigured: configured }) => setEmailConfigured(configured));
  }, []);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) return;

    setStatus("sending");
    const result = await requestMagicLink(email.trim());

    if (result.success) {
      setStatus("sent");
    } else {
      setStatus("error");
      setErrorMessage(result.error || "Something went wrong");
    }
  };

  if (status === "sent") {
    return (
      <div className="text-center p-3" data-layout-id={layoutEditingBuild ? "login-form-p-3-71c43c" : undefined}>
        <p className="text-sm text-gray-700 mb-1" data-layout-id={layoutEditingBuild ? "login-form-check-your-email-52fcce" : undefined}>Check your email</p>
        <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "login-form-we-sent-a-login-2734a6" : undefined}>
          We sent a login link to <strong data-layout-id={layoutEditingBuild ? "login-form-strong-47e668" : undefined}>{email}</strong>
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mt-2 text-xs text-gray-400 hover:text-gray-600 underline"
           data-layout-id={layoutEditingBuild ? "login-form-hover-text-gray-c18a79" : undefined}>
            Close
          </button>
        )}
      </div>
    );
  }

  if (emailConfigured === false) {
    return (
      <div className="text-center p-3" data-layout-id={layoutEditingBuild ? "login-form-p-3-a52647" : undefined}>
        <p className="text-sm text-gray-700 mb-1" data-layout-id={layoutEditingBuild ? "login-form-online-account-s-a668c1" : undefined}>Online account sign-in unavailable</p>
        <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "login-form-cloud-email-deli-449a98" : undefined}>Cloud email delivery is not configured. The timer works offline with a local profile.</p>
        {onClose && <button type="button" onClick={onClose} className="mt-2 text-xs text-gray-400 hover:text-gray-600 underline" data-layout-id={layoutEditingBuild ? "login-form-hover-text-gray-0371d4" : undefined}>Close</button>}
      </div>
    );
  }

  if (emailConfigured === null) {
    return <p className="text-xs text-gray-500 p-3" data-layout-id={layoutEditingBuild ? "login-form-p-3-d16776" : undefined}>Checking online account availability...</p>;
  }

  return (
    <form data-layout-id={layoutEditingBuild ? "login-form-form-d64af9" : undefined} onSubmit={handleSubmit} className="flex items-center gap-2">
      <Input
        value={email}
        onChange={setEmail}
        onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        placeholder="Email address"
        size="sm"
        className="text-xs w-44"
       layoutId={layoutEditingBuild ? "login-form-w-44-517e15" : undefined}/>
      <button
        type="submit"
        disabled={status === "sending" || !email.trim()}
        className="px-2 py-1 text-xs rounded bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50"
       data-layout-id={layoutEditingBuild ? "login-form-hover-bg-blue-60-ca27c7" : undefined}>
        {status === "sending" ? "Sending..." : "Log in"}
      </button>
      {status === "error" && <span className="text-xs text-red-500" data-layout-id={layoutEditingBuild ? "login-form-span-965ebb" : undefined}>{errorMessage}</span>}
    </form>
  );
}



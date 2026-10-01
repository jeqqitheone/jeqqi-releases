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
      <div className="text-center p-3">
        <p className="text-sm text-gray-700 mb-1">Check your email</p>
        <p className="text-xs text-gray-500">
          We sent a login link to <strong>{email}</strong>
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mt-2 text-xs text-gray-400 hover:text-gray-600 underline"
          >
            Close
          </button>
        )}
      </div>
    );
  }

  if (emailConfigured === false) {
    return (
      <div className="text-center p-3">
        <p className="text-sm text-gray-700 mb-1">Online account sign-in unavailable</p>
        <p className="text-xs text-gray-500">Cloud email delivery is not configured. The timer works offline with a local profile.</p>
        {onClose && <button type="button" onClick={onClose} className="mt-2 text-xs text-gray-400 hover:text-gray-600 underline">Close</button>}
      </div>
    );
  }

  if (emailConfigured === null) {
    return <p className="text-xs text-gray-500 p-3">Checking online account availability...</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <Input
        value={email}
        onChange={setEmail}
        onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        placeholder="Email address"
        size="sm"
        className="text-xs w-44"
      />
      <button
        type="submit"
        disabled={status === "sending" || !email.trim()}
        className="px-2 py-1 text-xs rounded bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50"
      >
        {status === "sending" ? "Sending..." : "Log in"}
      </button>
      {status === "error" && <span className="text-xs text-red-500">{errorMessage}</span>}
    </form>
  );
}



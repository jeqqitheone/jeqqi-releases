/** @jsxImportSource react */

import { useState } from "react";
import type { TimerState } from "../../shared/types.ts";
import type { StudioKareUser } from "../../shared/auth-types.ts";
import { logout, requestEmailChange } from "../utils/auth.ts";
import { LoginForm } from "./LoginForm.tsx";
import { Link } from "./Link.tsx";
import { Input } from "./ui/index.ts";

interface FooterProps {
  timerState: TimerState;
  authUser?: StudioKareUser | null;
  showNotification?: (message: string, type: "success" | "info" | "warning") => void;
}

export const Footer = function Footer({ authUser }: FooterProps) {
  const [showLogin, setShowLogin] = useState(false);
  const [showChangeEmail, setShowChangeEmail] = useState(false);
  const [changeEmailValue, setChangeEmailValue] = useState("");
  const [changeEmailStatus, setChangeEmailStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [changeEmailError, setChangeEmailError] = useState("");

  return (
    <footer className="flex flex-col gap-4 items-center p-4 mx-auto my-0 max-w-5xl text-xs">
      <a
        href="/settings.html"
        className="text-gray-400 hover:text-gray-600 underline"
        aria-label="Open Settings"
      >
        Settings
      </a>
      {authUser ? (
        <div className="flex flex-col items-center gap-1 text-gray-500">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span>{authUser.email}</span>
            <button
              type="button"
              onClick={() => { setShowChangeEmail((v) => !v); setChangeEmailStatus("idle"); setChangeEmailValue(""); }}
              className="text-gray-400 hover:text-gray-600 underline"
            >
              Change email
            </button>
            <button
              type="button"
              onClick={logout}
              className="text-gray-400 hover:text-gray-600 underline"
            >
              Log out
            </button>
          </div>
          {showChangeEmail && (
            changeEmailStatus === "sent" ? (
              <p className="text-xs text-gray-500">
                Check <strong>{changeEmailValue}</strong> for a confirmation link.
              </p>
            ) : (
              <form
                className="flex items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!changeEmailValue.trim()) return;
                  setChangeEmailStatus("sending");
                  const result = await requestEmailChange(changeEmailValue.trim());
                  if (result.success) {
                    setChangeEmailStatus("sent");
                  } else {
                    setChangeEmailStatus("error");
                    setChangeEmailError(result.error || "Something went wrong");
                  }
                }}
              >
                <Input
                  value={changeEmailValue}
                  onChange={setChangeEmailValue}
                  placeholder="New email address"
                  size="sm"
                  className="text-xs w-44 min-w-0"
                />
                <button
                  type="submit"
                  disabled={changeEmailStatus === "sending" || !changeEmailValue.trim()}
                  className="px-2 py-1 text-xs rounded bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50"
                >
                  {changeEmailStatus === "sending" ? "Sending..." : "Confirm"}
                </button>
                {changeEmailStatus === "error" && (
                  <span className="text-xs text-red-500">{changeEmailError}</span>
                )}
              </form>
            )
          )}
        </div>
      ) : showLogin ? (
        <LoginForm onClose={() => setShowLogin(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setShowLogin(true)}
          className="text-gray-400 hover:text-gray-600 underline"
        >
          Log in
        </button>
      )}
      <div className="text-gray-400">
        <Link href="https://studiokare.nl">Studio Kare</Link>, based on{" "}
        <Link href="https://val.town/x/nbbaier/thirdTimer">nbbaier's work</Link>
      </div>
    </footer>
  );
};



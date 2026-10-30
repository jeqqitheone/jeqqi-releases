import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import { useEffect, useState } from "react";
import type { StudioKareUser } from "../../shared/auth-types.ts";
import { logout, requestEmailChange } from "../utils/auth.ts";
import {isTauri} from "@tauri-apps/api/core";
import {LoginForm} from "./LoginForm.tsx";
import {AccountDialog} from "./AccountCloud.tsx";
import {LOCAL_PROFILE_KEY} from "../utils/local-profile.ts";
import { Input } from "./ui/index.ts";

interface AccountControlProps {
  authUser?: StudioKareUser | null;
}

export const AccountControl = function AccountControl({ authUser }: AccountControlProps) {
  const [googleName,setGoogleName]=useState<string|null>(()=>JSON.parse(localStorage.getItem(LOCAL_PROFILE_KEY)??"null")?.google?.name??null);
  useEffect(()=>{const refresh=()=>setGoogleName(JSON.parse(localStorage.getItem(LOCAL_PROFILE_KEY)??"null")?.google?.name??null);isTauri()&&(addEventListener("jeqqi-account",refresh),addEventListener("storage",refresh));return()=>{isTauri()&&(removeEventListener("jeqqi-account",refresh),removeEventListener("storage",refresh));};},[]);
  const [showLogin, setShowLogin] = useState(false);
  const [showChangeEmail, setShowChangeEmail] = useState(false);
  const [changeEmailValue, setChangeEmailValue] = useState("");
  const [changeEmailStatus, setChangeEmailStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [changeEmailError, setChangeEmailError] = useState("");

  return (
    <div className="account-control text-xs" data-layout-id={layoutEditingBuild ? "account-control-div-8e708a" : undefined}>
      {authUser ? (
        <div className="flex flex-col items-center gap-1 text-gray-500" data-layout-id={layoutEditingBuild ? "account-control-flex-col-a4a802" : undefined}>
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1" data-layout-id={layoutEditingBuild ? "account-control-flex-wrap-b3215e" : undefined}>
            <span data-layout-id={layoutEditingBuild ? "account-control-span-fa50f0" : undefined}>{authUser.email}</span>
            <button
              type="button"
              onClick={() => { setShowChangeEmail((v) => !v); setChangeEmailStatus("idle"); setChangeEmailValue(""); }}
              className="text-gray-400 hover:text-gray-600 underline"
             data-layout-id={layoutEditingBuild ? "account-control-hover-text-gray-e1d4e1" : undefined}>
              Change email
            </button>
            <button
              type="button"
              onClick={logout}
              className="text-gray-400 hover:text-gray-600 underline"
             data-layout-id={layoutEditingBuild ? "account-control-hover-text-gray-df3437" : undefined}>
              Log out
            </button>
          </div>
          {showChangeEmail && (
            changeEmailStatus === "sent" ? (
              <p className="text-xs text-gray-500" data-layout-id={layoutEditingBuild ? "account-control-check-for-a-conf-7e4562" : undefined}>
                Check <strong data-layout-id={layoutEditingBuild ? "account-control-strong-8460e4" : undefined}>{changeEmailValue}</strong> for a confirmation link.
              </p>
            ) : (
              <form data-layout-id={layoutEditingBuild ? "account-control-form-f66ae1" : undefined}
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
                 layoutId={layoutEditingBuild ? "account-control-w-44-e9e527" : undefined}/>
                <button
                  type="submit"
                  disabled={changeEmailStatus === "sending" || !changeEmailValue.trim()}
                  className="px-2 py-1 text-xs rounded bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50"
                 data-layout-id={layoutEditingBuild ? "account-control-hover-bg-blue-60-3dfa1f" : undefined}>
                  {changeEmailStatus === "sending" ? "Sending..." : "Confirm"}
                </button>
                {changeEmailStatus === "error" && (
                  <span className="text-xs text-red-500" data-layout-id={layoutEditingBuild ? "account-control-span-e1e907" : undefined}>{changeEmailError}</span>
                )}
              </form>
            )
          )}
        </div>
      ) : showLogin ? (
        isTauri()?<><AccountDialog onClose={() => setShowLogin(false)} /><button data-layout-id={layoutEditingBuild ? "accountcontrol-button-b86aaa69" : undefined} className="header-action" onClick={()=>setShowLogin(true)}>{googleName??"Log in"}</button></>:<LoginForm onClose={()=>setShowLogin(false)}/>
      ) : (
        <button
          type="button"
          onClick={() => setShowLogin(true)}
          className="header-action text-gray-400"
         data-layout-id={layoutEditingBuild ? "account-control-header-action-15cb7a" : undefined}>
          {googleName??"Log in"}
        </button>
      )}
    </div>
  );
};

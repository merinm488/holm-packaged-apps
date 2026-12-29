"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CircleUserRound, LogIn, LogOut, Save } from "lucide-react";
import Menu from "@/components/editor/menu";

type Account = { url: string; logoutURL: string; picture?: string };
type Session = Account | { loginURL: string };
const sameOrigin = (value: unknown) => {
  if (typeof value !== "string") return;
  const url = new URL(value, window.location.href);
  if (url.origin === window.location.origin) return url.href;
};

function Avatar({ picture }: { picture?: string }) {
  const [failed, setFailed] = useState(false);
  if (!picture || failed) return <CircleUserRound className="size-full" strokeWidth={1.5} aria-hidden />;
  // Holm serves the member's photo (or its own generated avatar) on this host.
  return (
    <img
      src={picture}
      width={36}
      height={36}
      alt=""
      className="size-full rounded-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function HolmAccountMenu({ onOpenChange, onSavedCopies, onError }: {
  onOpenChange: (open: boolean) => void;
  onSavedCopies: () => void;
  onError: (message: string) => void;
}) {
  // Only show Sign in after Holm confirms that there is no signed-in member.
  const [session, setSession] = useState<Session>();
  const account = session && "logoutURL" in session ? session : undefined;
  const [signingOut, setSigningOut] = useState(false);
  const pending = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    void fetch("/api/wireflow/session", {
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5_000)]),
    }).then(async (response) => {
      if (!response.ok) throw new Error("Session unavailable");
      const { member, accountURL, logoutURL, loginURL } = await response.json();
      if (request.signal.aborted) return;
      const login = sameOrigin(loginURL);
      const url = sameOrigin(accountURL);
      const logout = sameOrigin(logoutURL);
      if (member === null && login) setSession({ loginURL: login });
      else if (member && url && logout) setSession({ url, logoutURL: logout, picture: sameOrigin(member.picture) });
      else setSession(undefined);
    }).catch(() => {
      if (!request.signal.aborted) setSession(undefined);
    });
  }, []);

  useEffect(() => {
    refresh();
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      pending.current?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refresh]);

  async function signOut() {
    if (!account || signingOut) return;
    setSigningOut(true);
    try {
      const response = await fetch(account.logoutURL, {
        method: "POST",
        headers: { Accept: "application/json" },
        mode: "same-origin",
        redirect: "error",
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) throw new Error("Sign-out failed");
      window.location.reload();
    } catch {
      setSigningOut(false);
      onError("Couldn't sign out. Check your connection and try again.");
    }
  }

  return (
    <Menu
      label="Account menu"
      onOpenChange={(open) => {
        onOpenChange(open);
        if (open) refresh();
      }}
      side="bottom"
      align="end"
      trigger={
        <button
          type="button"
          aria-label="Account menu"
          title="Account menu"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-wire-blue transition hover:bg-wire-lavender sm:size-9"
        >
          <Avatar key={account?.picture} picture={account?.picture} />
        </button>
      }
      items={[
        { label: "Save", icon: <Save size={14} aria-hidden />, onSelect: onSavedCopies },
        ...(account ? [
          { label: "Account", icon: <CircleUserRound size={14} aria-hidden />, onSelect: () => window.location.assign(account.url) },
          { label: signingOut ? "Signing out…" : "Sign out", icon: <LogOut size={14} aria-hidden />, disabled: signingOut, onSelect: signOut },
        ] : session && "loginURL" in session ? [
          { label: "Sign in", icon: <LogIn size={14} aria-hidden />, onSelect: () => window.location.assign(session.loginURL) },
        ] : []),
      ]}
    />
  );
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, FolderOpen, Trash2 } from "lucide-react";
import { MAX_FILE_BYTES, parseFile, type Opened } from "@/lib/diagram/file";
const SUCCESS_NOTICE_MS = 5_000;

const API = "/api/wireflow";
const COPIES = API + "/copies";
const button = "rounded-md px-3 py-1.5 font-semibold text-wire-blue ring-1 ring-wire-blue/40 hover:bg-wire-lavender disabled:opacity-50";
const iconButton = "inline-flex size-9 shrink-0 items-center justify-center rounded-md text-ink-soft hover:bg-wire-lavender hover:text-wire-blue disabled:opacity-50";
type Copy = { id: string; title: string; savedAt: number };
type Page = { copies: Copy[]; cursor: string };
type Session = { member: null; loginURL: string } | { member: { id: string } };
type Props = { open: boolean; snapshot: () => string; onOpen: (copy: Opened & { name: string }) => void; onClose: () => void };

async function checked(response: Response) {
  if (response.ok) return response;
  if (response.status === 413) throw new Error("This copy is too large for this node. Your local diagram is unchanged; use Export JSON to keep a copy.");
  const payload = await response.json().catch(() => null);
  if (response.status === 409 && payload?.code === "SPACE_QUOTA_EXCEEDED") {
    throw new Error("This Space is out of storage. Export JSON, remove a saved copy, or ask the node operator about the storage limit.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error(payload?.error || "Your sign-in changed. Close and reopen the Save dialog.");
  }
  throw new Error(typeof payload?.error === "string" ? payload.error : "The node couldn't complete the request. Your local diagram is unchanged.");
}

function message(error: unknown) {
  if (error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError")) {
    return "Couldn't reach the node. Your local diagram is unchanged. Reopen the Save dialog to check whether a save completed before trying again.";
  }
  return error instanceof Error ? error.message : "Couldn't use saved copies.";
}

export default function HolmCopies({ open, snapshot, onOpen, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [session, setSession] = useState<Session>();
  const [copies, setCopies] = useState<Copy[]>([]);
  const [cursor, setCursor] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), SUCCESS_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (!open) return;
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, [open]);

  // Mount while the account menu is open so the list can load before selection.
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    const load = async () => {
      try {
        const info: Session = await (await checked(await fetch(API + "/session", { cache: "no-store", signal }))).json();
        if (controller.signal.aborted) return;
        if (info.member) {
          const page: Page = await (await checked(await fetch(COPIES, {
            cache: "no-store", headers: { "X-Wireflow-Member": info.member.id }, signal,
          }))).json();
          if (controller.signal.aborted) return;
          setCopies(page.copies);
          setCursor(page.cursor);
        }
        setSession(info);
      } catch (e) {
        if (!controller.signal.aborted) setError(message(e));
      }
    };
    void load();
    return () => controller.abort();
  }, []);

  async function request(path: string, init: RequestInit = {}) {
    if (!session?.member) throw new Error("Sign in to use saved copies.");
    return checked(await fetch(path, {
      ...init,
      cache: "no-store",
      headers: { ...init.headers, "X-Wireflow-Member": session.member.id },
      signal: AbortSignal.timeout(15_000),
    }));
  }

  async function act(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try { await operation(); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const name = title.trim();
    if (!name) return;
    void act(async () => {
      const body = snapshot();
      if (new Blob([body]).size > MAX_FILE_BYTES) throw new Error("This diagram exceeds the 5 MiB Wireflow file limit.");
      const result: { copy: Copy } = await (await request(COPIES, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Wireflow-Title": encodeURIComponent(name) },
        body,
      })).json();
      setCopies((previous) => [result.copy, ...previous]);
      setTitle("");
      setStatus("Saved a copy.");
    });
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="saved-copies-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      className="m-auto max-h-[85dvh] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-xl bg-white p-5 text-sm text-ink shadow-2xl ring-1 ring-wire-border backdrop:bg-ink/30"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="saved-copies-title" className="font-bold">Save</h2>
        <button autoFocus type="button" className={button} disabled={busy} onClick={onClose}>Close</button>
      </div>
      {session && !session.member && (
        <p className="mt-4"><a className="font-semibold text-wire-blue underline" href={session.loginURL}>Sign in</a> to save private copies. Local editing never requires sign-in.</p>
      )}
      {session?.member && (
        <>
          <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={save}>
            <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">
              Add name
              <input className="rounded-md border border-wire-border px-2 py-1.5 text-sm" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required disabled={busy} />
            </label>
            <button className={button} disabled={busy || !title.trim()}>Save</button>
          </form>
          <details className="group mt-5 rounded-md border border-wire-border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-md px-3 py-2 font-bold hover:bg-wire-canvas [&::-webkit-details-marker]:hidden">
              Saved items
              <ChevronDown className="group-open:rotate-180" size={16} aria-hidden />
            </summary>
            <div className="border-t border-wire-border px-3 py-2">
              {!copies.length && <p className="text-xs text-ink-soft">No saved items yet.</p>}
              <ul className="max-h-64 divide-y divide-wire-border overflow-y-auto overscroll-contain">
                {copies.map((copy) => (
                  <li key={copy.id} className="flex items-center gap-2 py-1">
                    <span className="min-w-0 flex-1 break-words">{copy.title}</span>
                    <button type="button" className={iconButton} aria-label={"Open " + copy.title} title="Open" disabled={busy} onClick={() => void act(async () => {
                      const text = await (await request(COPIES + "/" + encodeURIComponent(copy.id))).text();
                      onOpen({ ...parseFile(text), name: copy.title });
                    })}><FolderOpen size={16} aria-hidden /></button>
                    <button type="button" className={iconButton} aria-label={"Delete " + copy.title} title="Delete" disabled={busy} onClick={() => {
                      if (!window.confirm("Delete this saved copy? Your browser canvas is unchanged.")) return;
                      void act(async () => {
                        await request(COPIES + "/" + encodeURIComponent(copy.id), { method: "DELETE" });
                        setCopies((previous) => previous.filter((item) => item.id !== copy.id));
                        setStatus("Deleted the saved copy.");
                      });
                    }}><Trash2 size={16} aria-hidden /></button>
                  </li>
                ))}
              </ul>
              {cursor && <button type="button" className={button + " mt-2"} disabled={busy} onClick={() => void act(async () => {
                const page: Page = await (await request(COPIES + "?cursor=" + encodeURIComponent(cursor))).json();
                setCopies((previous) => [...previous, ...page.copies.filter((item) => !previous.some(({ id }) => id === item.id))]);
                setCursor(page.cursor);
              })}>Load more</button>}
            </div>
          </details>
        </>
      )}
      {busy && <p role="status" className="mt-3">Working…</p>}
      {status && <p role="status" className="mt-3">{status}</p>}
      {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}
    </dialog>
  );
}

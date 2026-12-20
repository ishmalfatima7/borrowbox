"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Send, X } from "lucide-react";
import { Avatar } from "./Avatar";
import { VerifiedBadge } from "./VerifiedBadge";
import { OverlayPresence } from "./OverlayPresence";

type Message = {
  id: string; senderName: string; senderRole: string; isSelf: boolean;
  avatar: string | null; body: string; createdAt: string;
};
type Thread = { messages: Message[]; canSend: boolean };
type Booking = {
  id: string; itemTitle: string; chatName: string; peerImage: string | null;
  peerVerified: boolean; messageCount: number; unreadMessageCount: number;
};
const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});
const replies = ["Meet at UVAS Main Gate?", "On my way for handover", "Item checked & ready"];

function useThread(id: string, open: boolean, admin = false) {
  const url = "/api/bookings/" + encodeURIComponent(id) + "/messages";
  const [thread, setThread] = useState<Thread>();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const version = useRef(0);

  useEffect(() => {
    if (!open) return;
    let controller: AbortController | undefined;
    let timer: number | undefined;
    async function read() {
      if (document.hidden || controller) return;
      const request = new AbortController();
      controller = request;
      const stamp = version.current;
      try {
        const res = await fetch(url, { cache: "no-store", signal: request.signal });
        if (!res.ok) throw new Error();
        const next: Thread = await res.json();
        if (!request.signal.aborted && stamp === version.current) {
          setThread(next);
          setError("");
        }
      } catch {
        if (!request.signal.aborted) setError("Could not refresh the chat. Reopen to retry.");
      } finally {
        if (controller === request) controller = undefined;
      }
    }
    function stop() {
      window.clearInterval(timer);
      controller?.abort();
      controller = undefined;
    }
    function sync() {
      stop();
      if (document.hidden) return;
      void read();
      if (!admin) timer = window.setInterval(read, 4000);
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => { stop(); document.removeEventListener("visibilitychange", sync); };
  }, [url, open, admin]);

  async function send(body: string) {
    if (!body.trim() || sending || !thread?.canSend) return false;
    setSending(true);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }) });
      const result = await res.json();
      if (!res.ok) {
        if (res.status === 403) setThread(prev => prev && { ...prev, canSend: false });
        throw new Error(result.error);
      }
      version.current++;
      setThread(prev => prev && !prev.messages.some(m => m.id === result.message.id)
        ? { ...prev, messages: [...prev.messages, result.message] } : prev);
      return true;
    } finally {
      setSending(false);
    }
  }
  return { thread, error, sending, send };
}

export function HandoverChatLog({ id }: { id: string }) {
  const { thread, error } = useThread(id, true, true);
  return (
    <section className="min-w-0 space-y-2 rounded-xl border p-4 text-xs">
      <h3 className="font-bold text-slate-900">Handover Chat Log {thread && "(" + thread.messages.length + ")"}</h3>
      <p className="text-slate-500">{error || (!thread ? "Loading…" : thread.messages.length ? "Read-only · PKT" : "No messages yet.")}</p>
      <ol className="max-h-60 space-y-2 overflow-y-auto overscroll-contain">
        {thread?.messages.map(m => (
          <li key={m.id} className="rounded-lg bg-slate-50 p-2 [overflow-wrap:anywhere]">
            <strong>{m.senderName} · {m.senderRole}</strong> · {time.format(new Date(m.createdAt))}
            <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BookingChatDrawer({ booking, role }: { booking: Booking; role: "Owner" | "Renter" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [failure, setFailure] = useState("");
  const { thread, error, sending, send } = useThread(booking.id, open);
  const list = useRef<HTMLOListElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const last = thread?.messages.at(-1)?.id;
  const unread = thread && thread.messages.length >= booking.messageCount ? 0 : booking.unreadMessageCount;
  useEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [last, open]);
  function close() {
    setOpen(false);
    if (thread && (booking.unreadMessageCount || thread.messages.length !== booking.messageCount)) router.refresh();
  }
  async function submit(body: string, quick = false) {
    setFailure("");
    try {
      if (await send(body) && !quick) setDraft("");
    } catch (e) {
      setFailure(e instanceof Error && e.message.startsWith("Use 1") ? e.message : "Message not sent. Try again.");
    }
    editor.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 hover:bg-emerald-100">
        <MessageCircle size={16} /> Message {role}
        {unread > 0 && <span aria-label={unread + " unread"} className="rounded-full bg-emerald-700 px-2 py-0.5 text-white">{unread}</span>}
      </button>
      <OverlayPresence>
        {open && (
          <dialog ref={show} aria-label="Private campus chat" onCancel={e => { e.preventDefault(); close(); }}
            onClick={e => { if (e.target === e.currentTarget) close(); }}
            className="inspect-drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-0 text-left text-sm font-normal text-slate-900 shadow-xl backdrop:bg-slate-950/40">
            <div className="flex h-full min-w-0 flex-col">
              <header className="flex shrink-0 items-center gap-3 p-4">
                <Avatar name={booking.chatName} image={booking.peerImage} size={42} />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 break-words font-bold">{booking.itemTitle}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <strong className="break-all">{booking.chatName}</strong>
                    {booking.peerVerified && <VerifiedBadge department="" compact />}
                  </div>
                </div>
                <button type="button" aria-label="Close chat" onClick={close} className="rounded-lg p-3 hover:bg-slate-100"><X size={18} /></button>
              </header>
              <p className="bg-emerald-50 px-4 py-2 text-xs leading-relaxed text-emerald-900">
                Private campus chat — coordinate handover here without sharing phone numbers or social handles.
              </p>
              <ol ref={list} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
                {!thread && !error && <li>Loading…</li>}
                {thread?.messages.length === 0 && <li className="text-center text-slate-500">No messages yet.</li>}
                {thread?.messages.map(m => (
                  <li key={m.id} className={`w-fit max-w-[86%] rounded-2xl px-3.5 py-2.5 ${m.isSelf
                    ? "ml-auto rounded-br-sm bg-emerald-700 text-white" : "rounded-bl-sm bg-slate-100"}`}>
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
                    <time className="mt-1 block text-right text-[10px] opacity-80" dateTime={m.createdAt}>{time.format(new Date(m.createdAt))} PKT</time>
                  </li>
                ))}
              </ol>
              {(failure || error) && <p role="alert" className="p-3 text-xs text-rose-700">{failure || error}</p>}
              {thread && (thread.canSend ? (
                <form className="shrink-0 space-y-3 border-t p-3 pb-[max(12px,env(safe-area-inset-bottom))]"
                  onSubmit={e => { e.preventDefault(); void submit(draft); }}>
                  <div className="flex flex-wrap gap-1.5">
                    {replies.map(reply => <button type="button" disabled={sending} key={reply} onClick={() => submit(reply, true)}
                      className="min-h-10 rounded-full border border-emerald-200 px-2.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50">{reply}</button>)}
                  </div>
                  <div className="flex items-end gap-2">
                    <textarea ref={editor} rows={2} maxLength={1000} aria-label="Message" placeholder="Write a message" value={draft}
                      readOnly={sending} onChange={e => setDraft(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault(); void submit(draft);
                        }
                      }} className="min-w-0 flex-1 resize-none rounded-xl border p-3 text-base focus:outline-emerald-700" />
                    <button aria-label="Send message" disabled={!draft.trim() || sending} className="rounded-xl bg-emerald-700 p-3 text-white disabled:opacity-40">
                      <Send size={20} />
                    </button>
                  </div>
                </form>
              ) : <p className="border-t bg-slate-50 p-4 text-center text-xs text-slate-600">This booking is closed. Chat is read-only.</p>)}
            </div>
          </dialog>
        )}
      </OverlayPresence>
    </>
  );
}

function show(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

"use client";

import { useEffect, useRef, useState } from "react";

export function ConfirmAction({ title, message, action, needsReason = false, busy, error, onCancel, onConfirm }: {
  title: string;
  message: string;
  action: string;
  needsReason?: boolean;
  busy: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="confirm-title" onCancel={event => {
      event.preventDefault();
      if (!busy) onCancel();
    }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50">
      <form className="space-y-4" onSubmit={event => {
        event.preventDefault();
        if (!busy) onConfirm(reason.trim());
      }}>
        <h2 id="confirm-title" className="text-xl font-bold">{title}</h2>
        <p className="break-words text-sm leading-relaxed text-slate-600">{message}</p>
        {needsReason && (
          <label className="block text-sm font-semibold">
            Reason for the audit log
            <textarea required minLength={3} maxLength={300} value={reason}
              onChange={e => setReason(e.target.value)} rows={3}
              className="mt-2 block w-full rounded-xl border border-slate-300 p-3 font-normal" />
          </label>
        )}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2 text-sm font-semibold">
          <button type="button" disabled={busy} onClick={onCancel}
            className="min-h-[44px] rounded-xl border px-4">Cancel</button>
          <button type="submit" disabled={busy || (needsReason && reason.trim().length < 3)}
            className="min-h-[44px] rounded-xl bg-rose-700 px-4 text-white disabled:opacity-50">
            {busy ? "Saving…" : action}
          </button>
        </div>
      </form>
    </dialog>
  );
}

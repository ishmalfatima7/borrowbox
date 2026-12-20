"use client";

import { createPortal } from "react-dom";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, Check, ChevronDown, Pencil, X } from "lucide-react";
import { faculties, facultyFor, matchesFaculty } from "@/lib/uvas-catalog";
import { OverlayPresence } from "./OverlayPresence";
import { Avatar } from "./Avatar";

export interface StudentProfile {
  name: string;
  image: string | null;
  department: string;
  degreeProgram: string | null;
  rollNumber: string;
}

const field = "block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-left text-sm font-normal text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";
const outline = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";

function CatalogPicker({ title, kind, value, department, onChange }: {
  department?: string;
  title: string; kind: "departments" | "programs"; value: string; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const term = search.toLowerCase().trim();
  const menu = useRef<HTMLDialogElement>(null);
  const faculty = department && facultyFor(department);
  const groups = (faculty ? [faculty] : faculties).map(group => ({
    faculty: group.faculty,
    options: group[kind].filter(item => (group.faculty + " " + item).toLowerCase().includes(term)),
  })).filter(group => group.options.length);

  useLayoutEffect(() => {
    const popup = menu.current;
    const trigger = button.current;
    if (!open || !popup || !trigger) return;
    const viewport = window.visualViewport;
    function place() {
      const rect = trigger!.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = Math.min(rect.width, (viewport?.width ?? window.innerWidth) - 24);
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const below = bottom - rect.bottom - 12;
      const above = rect.top - top - 12;
      const flip = below < 240 && above > below;
      const height = Math.min(240, Math.max(above, below, 0), bottom - top - 24);
      Object.assign(popup!.style, {
        left: Math.max(left + 12, Math.min(rect.left, left + (viewport?.width ?? window.innerWidth) - width - 12)) + "px",
        width: width + "px", height: height + "px",
        top: Math.max(top + 8, Math.min(bottom - height - 8, flip ? rect.top - height - 4 : rect.bottom + 4)) + "px",
      });
    }
    place();
    // A nested modal stays interactive above the native profile dialog's inert background.
    popup.showModal();
    popup.querySelector("input")?.focus({ preventScroll: true });
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
      popup.close();
    };
  }, [open]);

  function close() {
    setOpen(false);
    setSearch("");
    button.current?.focus({ preventScroll: true });
  }
  return (
    <div className="space-y-1.5">
      <span id={kind} className="text-xs font-semibold text-slate-700">{title}</span>
      <button type="button" ref={button} aria-expanded={open} aria-labelledby={kind + " " + kind + "-value"}
        onClick={() => setOpen(!open)} className={field + " flex items-center justify-between gap-3"}>
        <span id={kind + "-value"} className={value ? "" : "text-slate-500"}>{value || "Select " + title.toLowerCase()}</span>
        <ChevronDown size={16} className="shrink-0" />
      </button>
      {open && createPortal(
        <dialog ref={menu} aria-label={title + " options"}
          onKeyDown={e => {
            // Handle Escape before the browser can dismiss both nested dialogs.
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              close();
            }
          }}
          onCancel={e => { e.stopPropagation(); e.preventDefault(); close(); }}
          onClick={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) close();
          }}
          className="fixed inset-auto z-[100] m-0 max-h-60 max-w-none flex-col overflow-hidden rounded-xl border bg-white p-2 shadow-xl open:flex backdrop:bg-transparent">
          <input type="search" aria-label={"Search " + title} value={search}
            placeholder="Search by faculty or keyword" className={field}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain text-sm">
            {value && <button type="button" className="min-h-11 p-2 text-slate-600 underline" onClick={() => { onChange(""); close(); }}>Clear selection</button>}
            {!groups.length && <p className="p-3 text-slate-600">No matches found.</p>}
            {groups.map(group => (
              <section key={group.faculty}>
                <h4 className="bg-slate-100 p-2 text-xs font-bold text-slate-700">{group.faculty}</h4>
                {group.options.map(item => (
                  <button key={item} type="button" aria-pressed={value === item}
                    onClick={() => { onChange(item); close(); }}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-left hover:bg-emerald-50 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-900">
                    {item}{value === item && <Check size={16} />}
                  </button>
                ))}
              </section>
            ))}
          </div>
        </dialog>, document.body
      )}
    </div>
  );
}

async function cropPhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error("Unsupported photo");
  }
  const photo = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    const side = Math.min(photo.width, photo.height);
    ctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL("image/webp", 0.9);
  } finally {
    photo.close();
  }
}

function ProfileModal({ initial, onClose }: { initial: StudentProfile; onClose: (saved: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function changePhoto(photo?: File) {
    if (!photo) return;
    setReading(true);
    setError("");
    try {
      const image = await cropPhoto(photo);
      setProfile(p => ({ ...p, image }));
    } catch {
      setError("Choose a JPEG, PNG or WebP photo no larger than 2 MB.");
    } finally {
      setReading(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || reading) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profile, image: profile.image === initial.image ? undefined : profile.image }),
      });
      const result = await response.json();
      if (!response.ok) return setError(result.error || "Could not save your profile.");
      onClose(true);
    } catch {
      setError("Could not save your profile. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={e => { e.preventDefault(); if (e.target === e.currentTarget && !busy) onClose(false); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-3xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50">
      <form onSubmit={save} className="flex max-h-[90dvh] flex-col">
        <header className="sticky top-0 z-10 flex shrink-0 items-center bg-white justify-between border-b px-6 py-4">
          <h2 id="profile-title" className="text-xl font-extrabold">Student Profile</h2>
          <button type="button" aria-label="Close profile" disabled={busy} onClick={() => onClose(false)} className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]">
        <fieldset disabled={busy} className="min-w-0 space-y-4 p-4 sm:p-6">
          <div className="flex items-center gap-4 rounded-2xl bg-emerald-50 p-4">
            <Avatar name={profile.name} image={profile.image} size={64} />
            <div className="space-y-1">
              <p className="text-sm font-semibold">Profile picture (optional)</p>
              <input type="file" ref={file} hidden accept="image/jpeg,image/png,image/webp"
                onChange={e => { void changePhoto(e.target.files?.[0]); e.target.value = ""; }} />
              <div className="flex flex-wrap gap-3 text-xs font-bold">
                <button type="button" disabled={reading} onClick={() => file.current?.click()}
                  className="inline-flex items-center gap-1 py-1 text-emerald-800">
                  <Camera size={15} /> {profile.image ? "Change photo" : "Upload photo"}
                </button>
                {profile.image && <button type="button" disabled={reading} className="text-rose-700"
                  onClick={() => setProfile({ ...profile, image: null })}>Remove</button>}
              </div>
              <p className="text-xs text-slate-600">Public · JPEG, PNG or WebP up to 2 MB</p>
            </div>
          </div>
          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
            <span>Full name</span>
            <input className={field} required autoComplete="name" minLength={2} maxLength={80} value={profile.name}
              onChange={e => setProfile({ ...profile, name: e.target.value })} />
          </label>
          <p className="text-xs text-slate-500">Others see your first name and last initial. Student details below are optional.</p>
          <CatalogPicker title="Department" kind="departments" value={profile.department}
            onChange={department => setProfile({ ...profile, department,
              degreeProgram: matchesFaculty(department, profile.degreeProgram) ? profile.degreeProgram : null })} />
          <CatalogPicker title="Degree Program" department={profile.department} kind="programs" value={profile.degreeProgram || ""}
            onChange={degreeProgram => setProfile({ ...profile, degreeProgram: degreeProgram || null })} />
          <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
            <span>Student Card Roll Number</span>
            <input className={field} placeholder="2024-BBAE-035" autoComplete="off" maxLength={32} value={profile.rollNumber}
              onChange={e => setProfile({ ...profile, rollNumber: e.target.value })} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        </fieldset>
        </div>
        <footer className="sticky bottom-0 flex shrink-0 justify-end bg-white gap-2 border-t px-6 py-4">
          <button className={outline} type="button" disabled={busy} onClick={() => onClose(false)}>Cancel</button>
          <button disabled={busy || reading} className="min-h-[44px] rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
            {busy ? "Saving…" : "Save changes"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function ProfileEditor({ profile }: { profile: StudentProfile }) {
  const router = useRouter();
  const search = useSearchParams();
  const fromMenu = search.get("editProfile") === "1";
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={outline} onClick={() => setOpen(true)}>
        <Pencil size={15} /> Edit Profile
      </button>
      <OverlayPresence>
        {(open || fromMenu) && <ProfileModal initial={profile} onClose={saved => {
          setOpen(false);
          if (fromMenu) router.replace("/dashboard", { scroll: false });
          if (saved) router.refresh();
        }} />}
      </OverlayPresence>
    </>
  );
}

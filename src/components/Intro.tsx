'use client';

import { useEffect, useRef, useState } from 'react';
import Kiesel from './Kiesel';
import SponsorSlot from './SponsorSlot';

const SHOWN_MS = 5000;

/** The opening screen. The app loads behind it. It closes by itself, on Start, or on Escape. */
export default function Intro() {
  const [open, setOpen] = useState(true);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.matches(':modal')) {
      // The server sends the dialog open so that it is there from the first paint. Only a modal
      // dialog also keeps the keyboard and screen readers out of the app behind it.
      dialog.removeAttribute('open');
      dialog.showModal();
      dialog.focus();
    }
    const timer = setTimeout(() => setOpen(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!open) return null;
  return (
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-labelledby="intro-name"
      aria-describedby="intro-text"
      onClose={() => setOpen(false)}
      className="fixed inset-0 z-50 m-0 flex h-dvh max-h-none w-screen max-w-none flex-col items-center overflow-y-auto bg-[#edebe6] p-6 text-[#1c1c1a] outline-none"
    >
      <div className="my-auto flex shrink-0 flex-col items-center gap-8 [@media(max-height:35rem)]:flex-row">
        <p id="intro-text" className="max-w-sm rounded-3xl bg-white px-6 py-4 text-center text-lg text-balance">
          Hi, I’m Kiesel! Pick any place in the world and turn its map into a poster you can print.
        </p>
        <div className="mt-10 flex shrink-0 flex-col items-center">
          <Kiesel mood="happy" faceColor="#edebe6" className="w-44 origin-bottom motion-safe:animate-[kiesel-bounce_1.1s_infinite]" />
          <span aria-hidden className="h-2 w-28 rounded-full bg-black/15 motion-safe:animate-[kiesel-shadow_1.1s_infinite]" />
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded bg-[#1c1c1a] px-8 py-3 text-sm font-bold text-white"
        >
          Start
        </button>
      </div>
      <div className="flex flex-col items-center gap-4">
        <p id="intro-name" className="text-3xl font-bold tracking-tight">MapPoster</p>
        <SponsorSlot sponsor={null} />
      </div>
    </dialog>
  );
}

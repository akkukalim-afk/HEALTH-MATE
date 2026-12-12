import type { ReactNode } from 'react';

export function LavenderBackdrop({ children }: { children: ReactNode }) {
  return (
    <div className="hm-lavender-backdrop min-h-screen relative">
      {/* Soft blurred organic lavender blobs */}
      <div
        className="pointer-events-none fixed -top-24 -left-24 h-96 w-96 rounded-full bg-purple-300/30 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed top-1/3 -right-28 h-[28rem] w-[28rem] rounded-full bg-indigo-300/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-24 left-1/3 h-80 w-80 rounded-full bg-violet-200/40 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

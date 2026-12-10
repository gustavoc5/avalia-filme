"use client";

import { useProfile } from "@/components/ProfileProvider";

type Props = {
  ownerSub: string;
};

export function EditRatingButton({ ownerSub }: Props) {
  const { profile } = useProfile();

  if (!profile || profile.id !== ownerSub) return null;

  function onEdit() {
    if (typeof window === "undefined") return;
    const el = document.getElementById("avaliar");
    if (!el) return;
    window.history.replaceState(null, "", "#avaliar");
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      const firstFocusable = el.querySelector<HTMLElement>(
        "button, textarea, input",
      );
      firstFocusable?.focus({ preventScroll: true });
    });
  }

  return (
    <button
      type="button"
      className="btn-edit-ghost"
      onClick={onEdit}
    >
      Editar minha nota
    </button>
  );
}

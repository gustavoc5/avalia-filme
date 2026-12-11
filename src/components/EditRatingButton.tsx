"use client";

import { useProfile } from "@/components/ProfileProvider";

type Props = {
  ownerSub: string;
  onEdit?: () => void;
};

export function EditRatingButton({ ownerSub, onEdit }: Props) {
  const { profile } = useProfile();

  if (!profile || profile.id !== ownerSub) return null;

  function handleEdit() {
    if (typeof window === "undefined") return;
    window.history.replaceState(null, "", "#avaliar");
    if (onEdit) {
      onEdit();
      return;
    }
    const el = document.getElementById("avaliar");
    if (!el) return;
    window.requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      const firstFocusable = el.querySelector<HTMLElement>(
        "button, textarea, input",
      );
      firstFocusable?.focus({ preventScroll: true });
    });
  }

  return (
    <button type="button" className="btn-edit-ghost" onClick={handleEdit}>
      Editar minha nota
    </button>
  );
}

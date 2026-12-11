"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  text: string;
};

export function MovieOverview({ text }: Props) {
  const body = text.trim() || "Sem sinopse.";
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      if (expanded) return;
      // +1 tolerates subpixel rounding on mobile WebKit
      setClamped(el.scrollHeight > el.clientHeight + 1);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("orientationchange", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("orientationchange", measure);
    };
  }, [body, expanded]);

  const showToggle = clamped || expanded;

  return (
    <div className="movie-hero__overview-wrap">
      <p
        ref={ref}
        className={
          expanded
            ? "movie-hero__overview movie-hero__overview--expanded"
            : "movie-hero__overview"
        }
      >
        {body}
      </p>
      {showToggle ? (
        <button
          type="button"
          className="movie-hero__overview-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Mostrar menos" : "Ler mais"}
        </button>
      ) : null}
    </div>
  );
}

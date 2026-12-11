"use client";

type Props = {
  value: number;
  onChange?: (value: number) => void;
  size?: "sm" | "md";
};

const STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export function StarRating({ value, onChange, size = "md" }: Props) {
  const interactive = typeof onChange === "function";

  return (
    <div
      className={`star-rating star-rating--${size}`}
      role={interactive ? "radiogroup" : "img"}
      aria-label={
        value >= 0.5 ? `Nota ${value} de 5` : "Escolha uma nota de 0,5 a 5"
      }
    >
      {STEPS.filter((s) => s % 1 === 0).map((full) => {
        const filled = value >= full;
        const half = !filled && value >= full - 0.5;
        return (
          <span key={full} className="star-rating__unit">
            {interactive ? (
              <>
                <button
                  type="button"
                  className="star-rating__half"
                  aria-label={`${full - 0.5} estrelas`}
                  aria-checked={value === full - 0.5}
                  role="radio"
                  onClick={() => onChange(full - 0.5)}
                />
                <button
                  type="button"
                  className="star-rating__full"
                  aria-label={`${full} estrelas`}
                  aria-checked={value === full}
                  role="radio"
                  onClick={() => onChange(full)}
                />
              </>
            ) : null}
            <span
              className={`star-rating__glyph${filled ? " is-full" : half ? " is-half" : ""}`}
              aria-hidden
            >
              ★
            </span>
          </span>
        );
      })}
    </div>
  );
}

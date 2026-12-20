import { MathText } from "@/components/math-text";

type BilingualTextProps = {
  text: string | null | undefined;
  urdu?: string | null;
  className?: string;
  /** Clamp each language separately so one long version cannot hide the other. */
  clamp?: boolean;
};

export function BilingualText({
  text,
  urdu,
  className,
  clamp = false,
}: BilingualTextProps) {
  const primary = text?.trim() ?? "";
  const secondary = urdu?.trim() ?? "";

  if (!primary && !secondary) return null;

  return (
    <>
      {primary ? (
        <span
          className={[className, clamp ? "line-clamp-2" : ""]
            .filter(Boolean)
            .join(" ")}
          dir="auto"
        >
          <MathText text={primary} />
        </span>
      ) : null}
      {secondary ? (
        <span
          className={[
            "urdu urdu-block block",
            clamp ? "line-clamp-2" : "",
            primary ? "mt-1.5" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          dir="rtl"
          lang="ur"
        >
          <MathText text={secondary} />
        </span>
      ) : null}
    </>
  );
}

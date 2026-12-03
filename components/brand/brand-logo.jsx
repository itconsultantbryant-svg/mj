import Link from "next/link";
import { cn } from "@/lib/utils";
import { LOGO_SRC, SITE_NAME } from "@/lib/brand";

const heightClass = {
  sm: "h-8 max-h-8",
  md: "h-9 max-h-9 sm:h-11",
  lg: "h-12 max-h-12",
  xl: "h-16 max-h-16",
};

const wordmarkClass = {
  sm: "text-sm",
  md: "text-sm sm:text-lg",
  lg: "text-xl",
  xl: "text-2xl sm:text-3xl",
};

const submarkClass = {
  sm: "text-[0.5rem]",
  md: "text-[0.55rem]",
  lg: "text-[0.6rem]",
  xl: "text-[0.65rem]",
};

/**
 * @param {{
 *   href?: string | null;
 *   size?: keyof typeof heightClass;
 *   className?: string;
 *   imageClassName?: string;
 *   priority?: boolean;
 *   variant?: "default" | "splash";
 *   wordmark?: boolean;
 *   tone?: "default" | "light";
 * }} props
 */
export function BrandLogo({
  href = "/",
  size = "md",
  className,
  imageClassName,
  priority,
  variant = "default",
  wordmark = true,
  tone = "default",
}) {
  const content = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={LOGO_SRC}
        alt={SITE_NAME}
        className={cn(
          "w-auto shrink-0 object-contain bg-transparent",
          heightClass[size],
          variant === "splash" ? "drop-shadow-sm" : "",
          imageClassName
        )}
        style={{ background: "transparent" }}
        fetchPriority={priority ? "high" : undefined}
      />
      {wordmark ? (
        <span className="flex min-w-0 flex-col justify-center">
          <span
            className={cn(
              "font-extrabold leading-none tracking-[-0.03em]",
              wordmarkClass[size],
              tone === "light" ? "text-white" : "text-primary"
            )}
          >
            {SITE_NAME}
          </span>
          <span
            className={cn(
              "mt-1 font-semibold uppercase leading-none tracking-[0.3em]",
              submarkClass[size],
              tone === "light" ? "text-white/65" : "text-accent"
            )}
          >
            Liberia
          </span>
        </span>
      ) : null}
    </>
  );

  if (href == null) {
    return (
      <span className={cn("inline-flex items-center gap-2.5 bg-transparent", className)}>
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className={cn("inline-flex shrink-0 items-center gap-2.5 bg-transparent", className)}
      aria-label={`${SITE_NAME} home`}
    >
      {content}
    </Link>
  );
}

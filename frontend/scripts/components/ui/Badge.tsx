import React, { ReactNode } from "react";

type BadgeVariant = "neutral" | "primary" | "highlight" | "success";
type BadgeSize = "sm" | "md";

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  children: ReactNode;
  className?: string;
}

/**
 * Valeur ou période mise en exergue (« 0,741 ha / an », « 1er janv. 2011 – 1er janv. 2021 »).
 * Le badge du DSFR est réservé aux statuts et le tag aux mots-clés ou filtres : une valeur est
 * un texte de mention (gris, ou vert « succès » pour une valeur conforme à l'objectif).
 */
const VARIANT_CLASS: Record<BadgeVariant, string> = {
  neutral: "fr-text-mention--grey",
  primary: "fr-text-mention--grey",
  highlight: "fr-text-mention--grey",
  success: "fr-text-default--success",
};

const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  size = "md",
  children,
  className,
}) => (
  <span className={[size === "sm" ? "fr-text--xs" : "fr-text--sm", "fr-mb-0", VARIANT_CLASS[variant], className ?? ""].filter(Boolean).join(" ")}>
    {children}
  </span>
);

export default Badge;

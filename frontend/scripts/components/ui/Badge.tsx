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
 * Valeur ou période mise en exergue : composant Tag simple (non cliquable) du DSFR.
 * Le badge DSFR met son texte en capitales, ce qui dénaturerait les unités (« ha / an ») :
 * le tag est le composant DSFR prévu pour ces étiquettes.
 */
const VARIANT_CLASS: Record<BadgeVariant, string> = {
  neutral: "fr-tag--beige-gris-galet",
  primary: "",
  highlight: "",
  success: "fr-tag--green-emeraude",
};

const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  size = "md",
  children,
  className,
}) => (
  <span className={["fr-tag", size === "sm" ? "fr-tag--sm" : "", VARIANT_CLASS[variant], className ?? ""].filter(Boolean).join(" ")}>
    {children}
  </span>
);

export default Badge;

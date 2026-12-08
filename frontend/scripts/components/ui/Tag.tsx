import React, { ReactNode } from "react";

type TagVariant = "neutral" | "primary" | "success" | "error" | "highlight";
type TagSize = "sm" | "md";

interface TagProps {
  variant?: TagVariant;
  size?: TagSize;
  /** Classe d'icône DSFR (fr-icon-*) */
  icon?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

/** Couleurs illustratives du DSFR pour les tags (le tag par défaut est bleu France). */
const VARIANT_CLASS: Record<TagVariant, string> = {
  neutral: "fr-tag--beige-gris-galet",
  primary: "",
  highlight: "",
  success: "fr-tag--green-emeraude",
  error: "fr-tag--orange-terre-battue",
};

/** Composant Tag du DSFR : simple, avec icône, ou supprimable (fr-tag--dismiss). */
const Tag: React.FC<TagProps> = ({
  variant = "neutral",
  size = "md",
  icon,
  children,
  onDismiss,
  className,
}) => {
  const classes = [
    "fr-tag",
    size === "sm" ? "fr-tag--sm" : "",
    VARIANT_CLASS[variant],
    icon && !onDismiss ? `${icon} fr-tag--icon-left` : "",
    onDismiss ? "fr-tag--dismiss" : "",
    className ?? "",
  ].filter(Boolean).join(" ");

  if (onDismiss) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onDismiss}
        aria-label={`Supprimer ${typeof children === "string" ? children : ""}`}
      >
        {children}
      </button>
    );
  }

  return <span className={classes}>{children}</span>;
};

export default Tag;

import React, { forwardRef } from "react";
import { Link, LinkProps } from "react-router-dom";

type ButtonVariant = "primary" | "secondary" | "tertiary";
type ButtonSize = "md" | "sm";

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Classe d'icône DSFR (fr-icon-*) */
  icon?: string;
  iconPosition?: "left" | "right";
  /** Bouton tertiaire sans contour (fr-btn--tertiary-no-outline) */
  noBackground?: boolean;
  /** Action en ligne, sans cadre ni marge : rendue comme un lien DSFR (fr-link) */
  noPadding?: boolean;
  children?: React.ReactNode;
  className?: string;
}

type ButtonAsButton = BaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps> & {
    to?: never;
  };

type ButtonAsLink = BaseProps &
  Omit<LinkProps, keyof BaseProps> & {
    to: string;
  };

type ButtonProps = ButtonAsButton | ButtonAsLink;

/**
 * Bouton du DSFR (fr-btn et ses variantes secondaire, tertiaire, sm, icône à gauche ou à droite).
 * Avec `noPadding`, l'action est rendue comme un lien DSFR (fr-link) : c'est l'usage
 * des actions en ligne (fil d'Ariane d'exploration, « En savoir plus »).
 */
export const buttonClassName = ({
  variant = "primary",
  size = "md",
  icon,
  iconPosition = "left",
  noBackground = false,
  noPadding = false,
  hasLabel = true,
  className,
}: BaseProps & { hasLabel?: boolean }): string => {
  const classes: string[] = [];
  if (noPadding) {
    classes.push("fr-link");
    if (size === "sm") classes.push("fr-link--sm");
    if (icon) classes.push(icon, `fr-link--icon-${iconPosition}`);
  } else {
    classes.push("fr-btn");
    if (variant === "secondary") classes.push("fr-btn--secondary");
    if (variant === "tertiary") classes.push(noBackground ? "fr-btn--tertiary-no-outline" : "fr-btn--tertiary");
    if (size === "sm") classes.push("fr-btn--sm");
    if (icon) {
      classes.push(icon);
      if (hasLabel) classes.push(`fr-btn--icon-${iconPosition}`);
    }
  }
  if (className) classes.push(className);
  return classes.join(" ");
};

const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps>((props, ref) => {
  const {
    variant = "primary",
    size = "md",
    icon,
    iconPosition = "left",
    noBackground = false,
    noPadding = false,
    children,
    className,
  } = props;

  const classes = buttonClassName({
    variant,
    size,
    icon,
    iconPosition,
    noBackground,
    noPadding,
    hasLabel: children !== undefined && children !== null && children !== false,
    className,
  });

  if ("to" in props && props.to) {
    const { to, variant: _, size: __, icon: ___, iconPosition: ____, noBackground: _____, noPadding: ______, className: _______, ...linkProps } =
      props as ButtonAsLink;
    return (
      <Link to={to} ref={ref as React.Ref<HTMLAnchorElement>} className={classes} {...linkProps}>
        {children}
      </Link>
    );
  }

  const { variant: _, size: __, icon: ___, iconPosition: ____, noBackground: _____, noPadding: ______, className: _______, ...buttonProps } =
    props as ButtonAsButton;
  return (
    <button ref={ref as React.Ref<HTMLButtonElement>} className={classes} {...buttonProps}>
      {children}
    </button>
  );
});

Button.displayName = "Button";

export default Button;

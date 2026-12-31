// Theme Light
// Jetons du DSFR pour les composants stylés du tableau de bord

// ─── Palette de base ───
// Uniquement des jetons de couleur du DSFR (variables CSS), pour suivre aussi le thème sombre.
const palette = {
  // Bleu France
  primary: "var(--background-action-high-blue-france)",
  primaryHover: "var(--background-action-high-blue-france-hover)",
  primaryText: "var(--text-action-high-blue-france)",
  primaryBg: "var(--background-alt-blue-france)",
  primaryBgStrong: "var(--background-action-low-blue-france)",
  primaryBorder: "var(--border-default-blue-france)",

  // Neutres
  white: "var(--background-default-grey)",
  textOnPrimary: "var(--text-inverted-grey)",
  grey100: "var(--background-alt-grey)",
  grey200: "var(--background-alt-grey)",
  grey300: "var(--background-contrast-grey)",
  grey400: "var(--background-contrast-grey-hover)",
  grey600: "var(--text-mention-grey)",
  border: "var(--border-default-grey)",

  // Sémantiques
  success: "var(--text-default-success)",
  successHover: "var(--background-action-high-success-hover)",
  successBg: "var(--background-contrast-success)",
  successBorder: "var(--border-plain-success)",

  warning: "var(--text-default-warning)",
  warningHover: "var(--background-action-high-warning-hover)",
  warningBg: "var(--background-contrast-warning)",
  warningBorder: "var(--border-plain-warning)",

  error: "var(--text-default-error)",
  errorHover: "var(--background-action-high-error-hover)",
  errorBg: "var(--background-contrast-error)",
  errorBorder: "var(--border-plain-error)",

  // Autres
  yellow: "var(--yellow-tournesol-main-731)",
} as const;

export const theme = {
  // ─── Couleurs sémantiques ───
  colors: {
    // Primary
    primary: palette.primary,
    primaryHover: palette.primaryHover,
    primaryBg: palette.primaryBg,
    primaryBorder: palette.primaryBorder,

    // Accent
    // L'ancien accent violet (#4318FF) n'existe pas dans le DSFR : il devient le bleu France.
    accent: palette.primaryText,
    accentBg: palette.primaryBg,
    purple: palette.primaryText,
    purpleBg: palette.primaryBgStrong,
    purpleBorder: palette.primaryBorder,

    // Texte
    text: "var(--text-title-grey)",
    textLight: "var(--text-mention-grey)",
    textMuted: palette.grey600,

    // Fonds
    background: palette.white,
    backgroundAlt: palette.grey200,
    backgroundSubtle: palette.grey100,
    backgroundMuted: palette.grey300,
    backgroundMutedHover: palette.grey400,

    // Bordures
    border: palette.border,

    // Success
    success: palette.success,
    successHover: palette.successHover,
    successBg: palette.successBg,
    successBorder: palette.successBorder,

    // Warning
    warning: palette.warning,
    warningHover: palette.warningHover,
    warningBg: palette.warningBg,
    warningBorder: palette.warningBorder,

    // Error
    error: palette.error,
    errorHover: palette.errorHover,
    errorBg: palette.errorBg,
    errorBorder: palette.errorBorder,

    // Autres
    star: palette.yellow,
  },

  // ─── Boutons ───
  button: {
    primary: {
      background: palette.primary,
      backgroundHover: palette.primaryHover,
      color: palette.textOnPrimary,
    },
    secondary: {
      backgroundHover: palette.grey100,
      border: palette.primaryBorder,
      borderHover: palette.primaryBorder,
    },
    tertiary: {
      background: "transparent",
      backgroundHover: palette.grey200,
      color: palette.primaryText,
    },
  },

  // ─── Liens ───
  link: {
    color: palette.primaryText,
  },

  // ─── Typographie ───
  // Échelle typographique du DSFR (fr-text--xs, --sm, --md, fr-h6, fr-h4, fr-h3)
  fontSize: {
    xs: "0.75rem",
    sm: "0.875rem",
    md: "1rem",
    lg: "1.125rem",
    xl: "1.375rem",
    xxl: "1.75rem",
  },

  fontWeight: {
    normal: 400,
    medium: 500,
    // Marianne n'existe qu'en 300, 400, 500 et 700 : le demi-gras est rendu en gras.
    semibold: 700,
    bold: 700,
  },

  // ─── Espacements (multiples de l'unité DSFR de 0,25rem : 1v, 2v, 4v, 6v, 8v, 12v) ───
  spacing: {
    xs: "0.25rem",
    sm: "0.5rem",
    md: "1rem",
    lg: "1.5rem",
    xl: "2rem",
    xxl: "3rem",
  },

  // ─── Radius ───
  // Le DSFR n'arrondit pas les blocs ; seuls tags (1rem) et badges (0,25rem) le sont.
  radius: {
    default: "0",
    badge: "0.25rem",
    tag: "1rem",
    round: "50%",
  },

  // ─── Ombres ───
  // Élévations du DSFR
  shadow: {
    md: "var(--raised-shadow)",
    lg: "var(--overlap-shadow)",
  },
} as const;

export type Theme = typeof theme;

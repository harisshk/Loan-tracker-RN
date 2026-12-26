// Design tokens for the "smoked glass" theme: dark graphite, translucent panels
// and pale, muted accents. Accents are light, so text and icons placed on an
// accent fill use the dark `textOnAccent`.

export const colors = {
  // Surfaces
  page: "#141a1d",
  pageGradient: ["#38444a", "#1c2327", "#101417"] as const,
  /** Opaque: sheets, inputs, sticky bars and rows that cover other content. */
  surface: "#232b30",
  /** Translucent card fill; sits on the page gradient. */
  glass: "rgba(255, 255, 255, 0.075)",
  glassBorder: "rgba(255, 255, 255, 0.15)",
  surfaceMuted: "rgba(255, 255, 255, 0.05)",
  surfaceSunken: "rgba(255, 255, 255, 0.10)",
  surfaceRaised: "rgba(255, 255, 255, 0.18)",
  border: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.15)",
  overlay: "rgba(5, 8, 10, 0.66)",

  // Text
  text: "#f4f7f8",
  textSecondary: "#c3cdd2",
  textMuted: "#aab6bc",
  textOnAccent: "#12191c",

  // Brand / semantic (readable as text on every surface above)
  primary: "#dcebf0",
  primaryFill: "#a9d3c6",
  primarySoft: "rgba(220, 235, 240, 0.13)",
  indigo: "#bccbe6",
  indigoSoft: "rgba(188, 203, 230, 0.14)",
  violet: "#cdc3e4",
  violetFill: "#cdc3e4",
  violetSoft: "rgba(205, 195, 228, 0.14)",
  warning: "#e8cc9a",
  warningFill: "#dfbd82",
  warningSoft: "rgba(232, 204, 154, 0.15)",
  danger: "#f4a9ad",
  dangerFill: "#ee8f95",
  dangerSoft: "rgba(238, 143, 149, 0.15)",
  info: "#a9d0e2",
  infoFill: "#8fc0d6",
  infoSoft: "rgba(143, 192, 214, 0.15)",
  pink: "#e4bccd",
  pinkFill: "#d9a9be",
  pinkSoft: "rgba(217, 169, 190, 0.15)",

  // Hero panels
  heroGradient: ["#3a474d", "#283237", "#1c2428"] as const,
  heroText: "#ffffff",
  heroTextSecondary: "rgba(255, 255, 255, 0.78)",
  heroTextMuted: "rgba(255, 255, 255, 0.66)",
  heroDivider: "rgba(255, 255, 255, 0.12)",
  heroChip: "rgba(255, 255, 255, 0.09)",
  heroChipBorder: "rgba(255, 255, 255, 0.15)",
  heroAccent: "#dcebf0",
  heroTrack: "rgba(255, 255, 255, 0.13)",
  heroWarning: "#e8cc9a",

  // Payoff curve
  curve: "#e3f0f4",
  curveFill: "#cfe3ea",
} as const;

/** Per-item kind accents used for icons, chips and bars. */
export const kindColors = {
  emi: { fill: colors.indigo, text: colors.indigo, soft: colors.indigoSoft, icon: "card-outline" },
  bullet: { fill: colors.warningFill, text: colors.warning, soft: colors.warningSoft, icon: "flash-outline" },
  insurance: { fill: colors.infoFill, text: colors.info, soft: colors.infoSoft, icon: "shield-checkmark-outline" },
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  gutter: 20,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

const tabular = { fontVariant: ["tabular-nums"] as ("tabular-nums")[] };

export const type = {
  display: { fontSize: 38, lineHeight: 46, fontWeight: "300", letterSpacing: -1.4, ...tabular },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "600", letterSpacing: -0.4 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: "600", letterSpacing: -0.2 },
  amount: { fontSize: 17, lineHeight: 22, fontWeight: "600", letterSpacing: -0.3, ...tabular },
  amountSmall: { fontSize: 15, lineHeight: 20, fontWeight: "600", ...tabular },
  body: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
} as const;

export const shadow = {
  card: { boxShadow: "inset 0px 1px 0px rgba(255, 255, 255, 0.08)" },
  raised: { boxShadow: "0px 12px 32px rgba(0, 0, 0, 0.45)" },
  hero: { boxShadow: "inset 0px 1px 0px rgba(255, 255, 255, 0.12), 0px 16px 36px rgba(0, 0, 0, 0.28)" },
  fab: { boxShadow: "0px 6px 16px rgba(0, 0, 0, 0.30)" },
} as const;

export const motion = {
  fast: 150,
  base: 250,
  slow: 450,
  countUp: 700,
  stagger: 60,
  pressScale: 0.97,
} as const;

/** Minimum touch target (iOS HIG 44pt / Material 48dp). */
export const HIT = 44;

export const dashboardTheme = { colors, kindColors, space, radius, type, shadow, motion, HIT };
export default dashboardTheme;

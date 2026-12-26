import type { Config } from "tailwindcss";

/**
 * Design tokens from PRD §16.6. Colors are exposed through CSS variables
 * defined in src/styles/tokens.css so a single source drives both.
 */
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--cv-background)",
        surface: "var(--cv-surface)",
        "surface-muted": "var(--cv-surface-muted)",
        "surface-hover": "var(--cv-surface-hover)",
        primary: {
          DEFAULT: "var(--cv-primary)",
          hover: "var(--cv-primary-hover)",
          subtle: "var(--cv-primary-subtle)",
          "subtle-hover": "var(--cv-primary-subtle-hover)",
        },
        text: "var(--cv-text)",
        muted: "var(--cv-muted)",
        border: {
          DEFAULT: "var(--cv-border)",
          strong: "var(--cv-border-strong)",
          focus: "var(--cv-border-focus)",
        },
        danger: {
          DEFAULT: "var(--cv-danger)",
          subtle: "var(--cv-danger-subtle)",
        },
        success: "var(--cv-success)",
        info: "var(--cv-info)",
        warning: "var(--cv-warning)",
      },
      fontFamily: {
        heading: ["Manrope", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      fontSize: {
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.375rem" }],
        base: ["1rem", { lineHeight: "1.625rem" }],
        lg: ["1.125rem", { lineHeight: "1.75rem" }],
        xl: ["1.25rem", { lineHeight: "1.875rem" }],
        "2xl": ["1.5rem", { lineHeight: "2rem" }],
        "3xl": ["1.875rem", { lineHeight: "2.25rem" }],
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
        lg: "8px",
        xl: "12px",
      },
      spacing: {
        18: "4.5rem",
        sidebar: "16rem",
        topbar: "4rem",
      },
      transitionDuration: {
        DEFAULT: "150ms",
        press: "160ms",
        popover: "180ms",
        backdrop: "250ms",
        drawer: "500ms",
      },
      transitionTimingFunction: {
        out: "var(--ease-out)",
        "in-out": "var(--ease-in-out)",
        drawer: "var(--ease-drawer)",
      },
    },
  },
  plugins: [],
};

export default config;

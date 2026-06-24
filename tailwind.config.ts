import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Broadcast control-room palette
        base: "#0a0d13", // app background
        rack: "#0e131c", // header / chrome
        panel: "#111721", // cards / panels
        raised: "#161d29", // hovered / inset surfaces
        line: "#222b3a", // hairline borders
        fg: "#e7ebf2", // primary text
        muted: "#7e8a9c", // secondary text
        live: { DEFAULT: "#ff3b30", soft: "#ff6b63" }, // on-air / danger
        ready: "#f5a623", // ready / overtime warning
        done: "#27c499", // completed / ok
        accent: { DEFAULT: "#3d7eff", hover: "#588fff" }, // primary interactive
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SF Mono",
          "JetBrains Mono",
          "Cascadia Code",
          "Menlo",
          "monospace",
        ],
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.02) inset, 0 8px 24px -12px rgba(0,0,0,0.6)",
        glow: "0 0 0 1px rgba(61,126,255,0.35), 0 0 24px -6px rgba(61,126,255,0.45)",
      },
      keyframes: {
        "pulse-led": {
          "0%, 100%": { opacity: "1", boxShadow: "0 0 0 0 currentColor" },
          "50%": { opacity: "0.55", boxShadow: "0 0 0 4px transparent" },
        },
      },
      animation: {
        "pulse-led": "pulse-led 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;

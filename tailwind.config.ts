import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      // Values used by the UI that are not in Tailwind's default scale.
      spacing: {
        4.5: "1.125rem",
      },
      opacity: {
        85: "0.85",
      },
    },
  },
  plugins: [],
};

export default config;

import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ddc: {
          obsidian: '#121212',
          charcoal: '#18181b',
          steel: '#27272a',
          canvas: '#f4f5f7',
          orange: '#ea580c',
          'orange-hover': '#c2410c',
          amber: '#f59e0b',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Space Grotesk Variable"', '"Plus Jakarta Sans Variable"', 'system-ui', 'sans-serif'],
        serif: ['Georgia', '"Iowan Old Style"', '"Palatino Linotype"', '"Book Antiqua"', 'Palatino', 'serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;

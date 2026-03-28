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
        // MTG color identity palette
        white: '#f9faf5',
        blue: '#0e68ab',
        black: '#150b00',
        red: '#d3202a',
        green: '#00733e',
        gold: '#c2952a',
        colorless: '#ccc2c0',
      },
    },
  },
  plugins: [],
};

export default config;

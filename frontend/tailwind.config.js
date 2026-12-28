/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',

    // Or if using `src` directory:
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bg_color: 'rgba(0,0,0,0.7)',
        form_bg_color: 'rgba(0,0,0,0.3)',
        tag_color: '#00BAF4',
      },
      letterSpacing: {
        standard: '0.3px',
      },
      lineHeight: {
        standard: '24px',
      },
    },
  },
  plugins: [],
};

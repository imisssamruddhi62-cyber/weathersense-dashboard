/** @type {import('tailwindcss').Config} */
const c = (name) => `hsl(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: c('background'),
        foreground: c('foreground'),
        card: c('card'),
        muted: c('muted'),
        'muted-foreground': c('muted-foreground'),
        border: c('border'),
        primary: c('primary'),
        'primary-foreground': c('primary-foreground'),
        success: c('success'),
        warning: c('warning'),
        danger: c('danger'),
      },
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem' },
      boxShadow: { card: '0 1px 2px hsl(var(--shadow) / 0.25)' },
    },
  },
  plugins: [],
};

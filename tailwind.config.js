/** @type {import('tailwindcss').Config} */
const token = name => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  // O tema escuro continua usando a classe "night" no <html> (preferência salva em localStorage).
  darkMode: ['class', '.night'],
  // Classes montadas dinamicamente nos templates (ex.: theme-{{category.theme}})
  safelist: [
    'theme-light', 'theme-dark', 'tone-brand', 'tone-range', 'tone-low', 'tone-high', 'is-active', 'is-target', 'is-done', 'dots',
    // Ferramentas e quiz (classes montadas no JavaScript)
    'glu--low', 'glu--range', 'glu--high', 'is-low', 'is-high', 'is-range',
    'tir__seg--low', 'tir__seg--range', 'tir__seg--high', 'has-qr', 'is-complete', 'is-out', 'is-busy', 'is-invalid', 'ico-spin',
    'is-selected', 'is-correct', 'is-wrong', 'is-missed', 'is-locked', 'is-me', 'is-current', 'lvl--easy', 'lvl--medium', 'lvl--hard', 'lvl--very-hard', 'rank__pos--1', 'rank__pos--2', 'rank__pos--3', 'rank__row--top'
  ],
  content: [
    "./src/templates/**/*.html",
    "./src/templates/**/*.hbs",
    "./public/js/**/*.js",
    "./src/config/**/*.js",
    "./src/config/**/*.json",
    // Classes do texto formatado das respostas do FAQ (passos, avisos, prints)
    "./src/utils/richText.js"
  ],
  theme: {
    extend: {
      colors: {
        // Paleta nova (valores em src/styles/main.css, mudam no modo escuro)
        ink: token('ink'),
        muted: token('muted'),
        paper: token('paper'),
        card: token('card'),
        line: token('line'),
        brand: { DEFAULT: token('brand'), soft: token('brand-soft'), ink: token('brand-ink'), on: token('on-brand') },
        range: { DEFAULT: token('range'), soft: token('range-soft'), ink: token('range-ink') },
        low: { DEFAULT: token('low'), soft: token('low-soft'), ink: token('low-ink') },
        high: { DEFAULT: token('high'), soft: token('high-soft'), ink: token('high-ink') },
      },
      fontFamily: {
        sans: ['"Atkinson Hyperlegible Next"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Nunito', '"Atkinson Hyperlegible Next"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 2px 8px rgba(0, 0, 0, 0.1)',
        'card-hover': '0 8px 16px rgba(0, 0, 0, 0.15)',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in',
        'slide-up': 'slideUp 0.5s ease-out',
        'scale-in': 'scaleIn 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}

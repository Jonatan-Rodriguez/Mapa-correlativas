/** @type {import('tailwindcss').Config} */

// Todos los colores salen de variables CSS (src/index.css), definidas como triplets RGB
// para poder usar modificadores de opacidad cuando haga falta y cambiar de tema sin tocar componentes.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const state = (name) => ({
  bg: token(`st-${name}-bg`),
  border: token(`st-${name}-border`),
  fg: token(`st-${name}-fg`),
  muted: token(`st-${name}-muted`),
});

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        border: token('border'),
        'border-strong': token('border-strong'),
        fg: token('fg'),
        muted: token('muted'),
        'year-bg': token('year-bg'),
        'year-border': token('year-border'),
        'dim-bg': token('dim-bg'),
        'dim-border': token('dim-border'),
        'dim-fg': token('dim-fg'),
        accent: token('accent'),
        'accent-fg': token('accent-fg'),
        'accent-soft': token('accent-soft'),
        'accent-soft-fg': token('accent-soft-fg'),
        danger: token('danger'),
        'danger-bg': token('danger-bg'),
        'danger-border': token('danger-border'),
        'danger-fg': token('danger-fg'),
        'arrow-in': token('arrow-in'),
        'arrow-out': token('arrow-out'),
        st: {
          bloqueada: state('bloqueada'),
          disponible: state('disponible'),
          cursando: state('cursando'),
          regular: state('regular'),
          aprobada: state('aprobada'),
        },
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
      },
    },
  },
  plugins: [],
};

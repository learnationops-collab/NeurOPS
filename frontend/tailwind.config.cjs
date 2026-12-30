// Los colores del tema son variables: sin esto, `bg-primary/20` no genera nada (Tailwind no puede ponerle
// transparencia a un `var()`). Sin transparencia queda el `var()` de siempre.
const tono = (variable) => ({ opacityValue }) => (
    opacityValue === undefined || String(opacityValue).startsWith('var(')
        ? `var(${variable})`
        : `color-mix(in srgb, var(${variable}) ${Number((opacityValue * 100).toFixed(2))}%, transparent)`
);

/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    DEFAULT: tono('--color-primary'),
                    foreground: tono('--primary-foreground'),
                },
                'primary-hover': tono('--color-primary-hover'),
                secondary: {
                    DEFAULT: tono('--color-secondary'),
                    foreground: tono('--secondary-foreground'),
                },
                'secondary-hover': tono('--color-secondary-hover'),
                accent: tono('--color-accent'),
                surface: tono('--color-surface'),
                'surface-hover': tono('--color-surface-hover'),
                /* --- shadcn/rare-ui semantic tokens ---
                   Bridged onto the existing theme vars above (not new brand colors) so
                   components from the rare-ui registry inherit the app's live theme/dark
                   mode automatically. See src/index.css for the --background/--card/etc
                   definitions. */
                background: tono('--background'),
                foreground: tono('--foreground'),
                card: {
                    DEFAULT: tono('--card'),
                    foreground: tono('--card-foreground'),
                },
                popover: {
                    DEFAULT: tono('--popover'),
                    foreground: tono('--popover-foreground'),
                },
                muted: {
                    DEFAULT: tono('--muted'),
                    foreground: tono('--muted-foreground'),
                },
                destructive: {
                    DEFAULT: tono('--destructive'),
                    foreground: tono('--destructive-foreground'),
                },
                border: tono('--color-border'),
                input: tono('--color-border'),
                ring: tono('--color-primary'),
            },
            backgroundColor: {
                main: tono('--color-bg'),
                glass: tono('--glass-bg'),
            },
            textColor: {
                base: tono('--color-text-base'),
                muted: tono('--color-text-muted'),
            },
            borderRadius: {
                main: 'var(--radius-main)',
                round: 'var(--radius-round)',
                btn: 'var(--radius-button)',
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)',
            },
            fontFamily: {
                main: 'var(--font-body)',
                header: 'var(--font-header)',
            },
            borderColor: {
                base: tono('--color-border'),
                'base-hover': tono('--color-border-hover'),
                glass: tono('--glass-border'),
            },
            backdropBlur: {
                glass: 'var(--glass-blur)',
            },
            boxShadow: {
                'glass': '0 4px 30px rgba(0, 0, 0, 0.5)',
                'glow': '0 0 20px rgba(157, 78, 221, 0.5)', /* Purple glow */
            },
            backgroundImage: {
                'gradient-primary': 'linear-gradient(to right, #a855f7, #d946ef)',
                'gradient-glow': 'linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 100%)',
            },
            keyframes: {
                'accordion-down': {
                    from: { height: '0' },
                    to: { height: 'var(--radix-accordion-content-height)' },
                },
                'accordion-up': {
                    from: { height: 'var(--radix-accordion-content-height)' },
                    to: { height: '0' },
                },
            },
            animation: {
                'accordion-down': 'accordion-down 0.2s ease-out',
                'accordion-up': 'accordion-up 0.2s ease-out',
            },
        },
    },
    plugins: [],
}

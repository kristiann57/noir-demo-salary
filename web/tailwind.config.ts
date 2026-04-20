import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'] },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-up': 'slideUp 0.25s ease-out',
        'glow-in': 'glowIn 0.4s ease-out',
      },
      keyframes: {
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        glowIn: {
          '0%': { opacity: '0', boxShadow: 'none' },
          '100%': { opacity: '1', boxShadow: '0 0 24px rgba(52,211,153,0.2)' },
        },
      },
      boxShadow: {
        vault: '0 0 0 1px rgba(52,211,153,0.12), 0 0 32px rgba(52,211,153,0.06)',
        'vault-hover': '0 0 0 1px rgba(52,211,153,0.3), 0 0 40px rgba(52,211,153,0.12)',
        'emerald-glow': '0 0 20px rgba(52,211,153,0.25)',
      },
    },
  },
  plugins: [],
};

export default config;

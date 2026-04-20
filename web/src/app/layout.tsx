import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Shielded Credit Line · Aztec',
  description: 'Privacy-preserving credit line on Aztec Protocol',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="bg-black">
      <body className="min-h-screen bg-black text-zinc-100 font-mono">
        {/* Subtle grid background */}
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(rgba(52,211,153,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(52,211,153,0.02) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}

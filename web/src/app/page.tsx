import { AztecProvider } from '@/components/AztecProvider';
import { PayrollDashboard } from '@/components/PayrollDashboard';

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <header className="fixed top-0 inset-x-0 border-b border-zinc-900 bg-black/80 backdrop-blur-sm z-20">
        <div className="max-w-2xl mx-auto px-4 h-10 flex items-center justify-between">
          <span className="text-[10px] text-emerald-500/60 tracking-[0.4em] uppercase">
            Aztec · Shielded Payroll
          </span>
          <span className="text-[10px] text-zinc-700 tracking-widest">v4.2.0</span>
        </div>
      </header>

      <AztecProvider>
        <PayrollDashboard />
      </AztecProvider>

      <footer className="fixed bottom-0 inset-x-0 border-t border-zinc-900 bg-black/80 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 h-8 flex items-center justify-center">
          <span className="text-[9px] text-zinc-800 tracking-[0.3em] uppercase">
            Private · Zero-Knowledge · End-to-End
          </span>
        </div>
      </footer>
    </main>
  );
}

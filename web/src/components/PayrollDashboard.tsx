'use client';
import { useState } from 'react';
import { usePayroll } from './AztecProvider';
import { RoleToggle } from './RoleToggle';
import { EmployerPanel } from './EmployerPanel';
import { EmployeePanel } from './EmployeePanel';

type Role = 'employer' | 'employee';

export function PayrollDashboard() {
  const { booting, txPhase, txError } = usePayroll();
  const [role, setRole] = useState<Role>('employer');

  if (booting) {
    return (
      <div className="text-center space-y-3 py-12">
        <div className="text-emerald-500/50 text-xs tracking-widest uppercase animate-pulse">
          Initializing wallet & deploying contract...
        </div>
        <div className="text-[10px] text-zinc-700">This may take a minute on first run</div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg space-y-6">
      {/* Demo disclaimer */}
      <div className="rounded border border-yellow-900/40 bg-yellow-900/10 px-3 py-2">
        <p className="text-[10px] text-yellow-600/80 leading-relaxed">
          <strong className="text-yellow-500">Demo mode: shared PXE.</strong>{' '}
          All accounts share one server-side key store. In production each user runs their own PXE and only they can decrypt their notes. The blockchain itself remains fully private regardless.
        </p>
      </div>

      {/* Role toggle */}
      <div className="flex justify-center">
        <RoleToggle role={role} onChange={setRole} />
      </div>

      {/* Panel */}
      <div className="rounded border border-zinc-900 bg-zinc-950/80 p-6">
        {role === 'employer' ? <EmployerPanel /> : <EmployeePanel />}
      </div>

      {/* TX status bar */}
      {txPhase !== 'idle' && (
        <div className={`text-center text-xs py-2 rounded border ${
          txPhase === 'error'
            ? 'border-red-900/50 text-red-400 bg-red-900/10'
            : txPhase === 'done'
            ? 'border-emerald-900/50 text-emerald-400 bg-emerald-900/10'
            : 'border-zinc-800 text-zinc-400 bg-zinc-900/50 animate-pulse'
        }`}>
          {txPhase === 'sending' && 'Broadcasting transaction...'}
          {txPhase === 'done' && 'Transaction confirmed'}
          {txPhase === 'error' && (txError ?? 'Transaction failed')}
        </div>
      )}
    </div>
  );
}

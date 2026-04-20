'use client';
import { useState } from 'react';
import { usePayroll } from './AztecProvider';

export function EmployeePanel() {
  const { employees, balances, claimSalary, txPhase } = usePayroll();
  const [activeIdx, setActiveIdx] = useState(0);

  const employee = employees[activeIdx];
  const bal = employee ? balances[employee.address] : null;
  const busy = txPhase === 'sending';
  const hasPending = bal ? Number(bal.total) > 0 : false;

  return (
    <div className="space-y-6">
      {/* Account tabs */}
      <div className="flex gap-1 border-b border-zinc-900 pb-2">
        {employees.map((e, i) => (
          <button
            key={e.address}
            onClick={() => setActiveIdx(i)}
            className={`px-4 py-1.5 text-xs rounded-t transition-colors ${
              i === activeIdx
                ? 'text-emerald-400 border-b-2 border-emerald-500'
                : 'text-zinc-600 hover:text-zinc-400'
            }`}
          >
            {e.name}
          </button>
        ))}
      </div>

      {employee && (
        <>
          <div>
            <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-1">Address</p>
            <p className="font-mono text-[10px] text-zinc-500 break-all">{employee.address}</p>
          </div>

          <div className="rounded border border-zinc-800 p-4 space-y-1">
            <p className="text-[10px] text-zinc-600 tracking-widest uppercase">Pending salary</p>
            <p className="text-3xl font-mono text-emerald-400">{bal?.total ?? '--'}</p>
            <p className="text-[10px] text-zinc-600">
              {bal ? `${bal.count} unclaimed note${Number(bal.count) !== 1 ? 's' : ''}` : ''}
            </p>
          </div>

          <button
            onClick={() => claimSalary(employee.address)}
            disabled={busy || !hasPending}
            className="w-full py-2 rounded border border-emerald-500/30 text-emerald-400 text-sm tracking-widest uppercase hover:bg-emerald-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            {busy ? 'Claiming...' : 'Claim All'}
          </button>

          {Number(bal?.count ?? 0) > 0 && (
            <div>
              <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-2">Note breakdown</p>
              <div className="space-y-1">
                {Array.from({ length: Number(bal!.count) }).map((_, i) => (
                  <div key={i} className="flex justify-between text-xs text-zinc-500 px-2 py-1 rounded bg-zinc-950">
                    <span>Note #{i + 1}</span>
                    <span className="font-mono">{Math.floor(Number(bal!.total) / Number(bal!.count))}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

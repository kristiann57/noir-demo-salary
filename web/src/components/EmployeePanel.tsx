'use client';
import { useState } from 'react';
import { usePayroll } from './AztecProvider';

export function EmployeePanel() {
  const { employees, balances, preferences, claimSalary, setPreference, txPhase } = usePayroll();
  const [activeIdx, setActiveIdx] = useState(0);

  const employee = employees[activeIdx];
  const bal = employee ? balances[employee.address] : null;
  const pref = employee ? preferences[employee.address] : null;
  const busy = txPhase === 'sending';

  const preferToken = pref?.preferToken ?? false;
  const changesUsed = pref?.changesUsed ?? 0;
  const changesLeft = 6 - changesUsed;
  const hasPendingNotes = bal ? Number(bal.noteCount) > 0 : false;

  return (
    <div className="space-y-6">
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

          {/* Preference toggle */}
          <div className="rounded border border-zinc-800 p-3 space-y-2">
            <div className="flex justify-between items-center">
              <p className="text-[10px] text-zinc-600 tracking-widest uppercase">Payment preference</p>
              <span className="text-[10px] text-zinc-600">{changesLeft} change{changesLeft !== 1 ? 's' : ''} left this year</span>
            </div>
            <div className="flex rounded border border-zinc-800 overflow-hidden text-[11px] tracking-widest uppercase">
              {[false, true].map(val => (
                <button
                  key={String(val)}
                  disabled={busy || preferToken === val || changesLeft === 0}
                  onClick={() => setPreference(employee.address, val)}
                  className={`flex-1 py-1.5 transition-colors ${
                    preferToken === val
                      ? val ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'
                      : 'text-zinc-600 hover:text-zinc-400 disabled:opacity-30 disabled:cursor-not-allowed'
                  }`}
                >
                  {val ? 'Token' : 'Note'}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-zinc-600">
              {preferToken
                ? 'Employer sends SAL tokens directly -- no claim needed'
                : 'Employer creates encrypted notes -- claim manually below'}
            </p>
          </div>

          {/* Balances */}
          <div className="space-y-2">
            {!preferToken && (
              <div className="rounded border border-zinc-800 p-4 space-y-1">
                <p className="text-[10px] text-zinc-600 tracking-widest uppercase">Pending notes</p>
                <p className="text-3xl font-mono text-emerald-400">{bal?.noteBalance ?? '--'}</p>
                <p className="text-[10px] text-zinc-600">
                  {bal ? `${bal.noteCount} unclaimed note${Number(bal.noteCount) !== 1 ? 's' : ''}` : ''}
                </p>
              </div>
            )}
            <div className="rounded border border-zinc-800 p-4 space-y-1">
              <p className="text-[10px] text-zinc-600 tracking-widest uppercase">SAL token balance</p>
              <p className={`text-3xl font-mono ${preferToken ? 'text-blue-400' : 'text-zinc-500'}`}>
                {bal?.tokenBalance ?? '--'}
              </p>
              {preferToken && (
                <p className="text-[10px] text-zinc-600">Updates immediately on each payment</p>
              )}
            </div>
          </div>

          {/* Claim button (NOTE mode only) */}
          {!preferToken && (
            <button
              onClick={() => claimSalary(employee.address)}
              disabled={busy || !hasPendingNotes}
              className="w-full py-2 rounded border border-emerald-500/30 text-emerald-400 text-sm tracking-widest uppercase hover:bg-emerald-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              {busy ? 'Claiming...' : 'Claim All Notes'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

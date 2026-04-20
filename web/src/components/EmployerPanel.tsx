'use client';
import { useState } from 'react';
import { usePayroll } from './AztecProvider';

export function EmployerPanel() {
  const { employees, balances, preferences, employer, employerTokenBalance, paySalary, txPhase } = usePayroll();
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [amount, setAmount] = useState('');

  const busy = txPhase === 'sending';
  const selectedPref = selectedEmployee ? preferences[selectedEmployee] : null;
  const preferToken = selectedPref?.preferToken ?? false;

  async function handlePay() {
    if (!selectedEmployee || !amount) return;
    await paySalary(selectedEmployee, amount, preferToken);
    setAmount('');
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-1">Employer address</p>
          <p className="font-mono text-[10px] text-zinc-500 break-all">{employer ?? '...'}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-1">Balance</p>
          <p className="font-mono text-emerald-400 text-sm">{employerTokenBalance} SAL</p>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-[10px] text-zinc-600 tracking-widest uppercase">Issue salary</p>
        <div className="flex gap-2">
          <select
            value={selectedEmployee}
            onChange={e => setSelectedEmployee(e.target.value)}
            disabled={busy}
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-300 focus:outline-none focus:border-emerald-500/50"
          >
            <option value="">Select employee...</option>
            {employees.map(e => (
              <option key={e.address} value={e.address}>{e.name}</option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            placeholder="Amount"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            disabled={busy}
            className="w-32 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm text-zinc-300 focus:outline-none focus:border-emerald-500/50"
          />
        </div>

        {selectedEmployee && selectedPref && (
          <div className={`text-[10px] px-2 py-1 rounded border ${
            preferToken
              ? 'border-blue-900/40 text-blue-400 bg-blue-900/10'
              : 'border-zinc-800 text-zinc-500'
          }`}>
            {preferToken
              ? 'Token transfer -- SAL will move immediately via authwit'
              : 'Note mode -- encrypted note will be created for employee to claim'}
          </div>
        )}

        <button
          onClick={handlePay}
          disabled={busy || !selectedEmployee || !amount}
          className="w-full py-2 rounded border border-emerald-500/30 text-emerald-400 text-sm tracking-widest uppercase hover:bg-emerald-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          {busy ? 'Sending...' : preferToken ? 'Pay (Token Transfer)' : 'Pay (Salary Note)'}
        </button>
      </div>

      <div>
        <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-3">Employee overview</p>
        <div className="divide-y divide-zinc-900">
          {employees.map(e => {
            const bal = balances[e.address];
            const pref = preferences[e.address];
            return (
              <div key={e.address} className="flex justify-between items-center py-2 gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm text-zinc-300">{e.name}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded border ${
                    pref?.preferToken
                      ? 'border-blue-900/50 text-blue-400'
                      : 'border-zinc-800 text-zinc-600'
                  }`}>
                    {pref ? (pref.preferToken ? 'TOKEN' : 'NOTE') : '...'}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  {pref?.preferToken ? (
                    <span className="font-mono text-blue-400 text-sm">{bal?.tokenBalance ?? '--'} SAL</span>
                  ) : (
                    <span className="font-mono text-emerald-400 text-sm">
                      {bal ? `${bal.noteBalance} (${bal.noteCount} notes)` : '--'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

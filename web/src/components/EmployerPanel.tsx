'use client';
import { useState } from 'react';
import { usePayroll } from './AztecProvider';

export function EmployerPanel() {
  const { employees, balances, employer, paySalary, txPhase } = usePayroll();
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [amount, setAmount] = useState('');

  const busy = txPhase === 'sending';

  async function handlePay() {
    if (!selectedEmployee || !amount) return;
    await paySalary(selectedEmployee, amount);
    setAmount('');
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-1">Employer address</p>
        <p className="font-mono text-[10px] text-zinc-500 break-all">{employer ?? '...'}</p>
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
        <button
          onClick={handlePay}
          disabled={busy || !selectedEmployee || !amount}
          className="w-full py-2 rounded border border-emerald-500/30 text-emerald-400 text-sm tracking-widest uppercase hover:bg-emerald-500/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          {busy ? 'Sending...' : 'Pay Salary'}
        </button>
      </div>

      <div>
        <p className="text-[10px] text-zinc-600 tracking-widest uppercase mb-3">Employee balances</p>
        <div className="divide-y divide-zinc-900">
          {employees.map(e => {
            const bal = balances[e.address];
            return (
              <div key={e.address} className="flex justify-between items-center py-2">
                <div>
                  <span className="text-sm text-zinc-300">{e.name}</span>
                  <span className="ml-2 text-[10px] text-zinc-600">
                    {bal ? `${bal.count} note${Number(bal.count) !== 1 ? 's' : ''}` : '...'}
                  </span>
                </div>
                <span className="font-mono text-emerald-400 text-sm">
                  {bal ? bal.total : '--'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

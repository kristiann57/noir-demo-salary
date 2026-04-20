'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export type TxPhase = 'idle' | 'sending' | 'done' | 'error';

export type EmployeeAccount = {
  name: string;
  address: string;
};

export type BalanceInfo = {
  address: string;
  total: string;
  count: string;
};

type PayrollCtx = {
  employer: string | null;
  employees: EmployeeAccount[];
  balances: Record<string, BalanceInfo>;
  booting: boolean;
  txPhase: TxPhase;
  txError: string | null;
  paySalary: (employeeAddress: string, amount: string) => Promise<void>;
  claimSalary: (employeeAddress: string) => Promise<void>;
  refresh: (address?: string) => Promise<void>;
};

const Ctx = createContext<PayrollCtx | null>(null);

export function usePayroll() {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePayroll must be used inside <AztecProvider>');
  return c;
}

async function apiFetch<T>(url: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, opts);
  const json = await res.json() as T & { error?: string };
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `HTTP ${res.status}`);
  return json;
}

export function AztecProvider({ children }: { children: React.ReactNode }) {
  const [employer, setEmployer] = useState<string | null>(null);
  const [employees, setEmployees] = useState<EmployeeAccount[]>([]);
  const [balances, setBalances] = useState<Record<string, BalanceInfo>>({});
  const [booting, setBooting] = useState(true);
  const [txPhase, setTxPhase] = useState<TxPhase>('idle');
  const [txError, setTxError] = useState<string | null>(null);
  const activeRef = useRef(false);

  const refresh = useCallback(async (address?: string) => {
    const addrs = address ? [address] : employees.map(e => e.address);
    const updates = await Promise.all(
      addrs.map(a => apiFetch<BalanceInfo>(`/api/balance?address=${a}`))
    );
    if (!activeRef.current) return;
    setBalances(prev => {
      const next = { ...prev };
      for (const b of updates) next[b.address] = b;
      return next;
    });
  }, [employees]);

  useEffect(() => {
    activeRef.current = true;
    apiFetch<{ employer: string; employees: EmployeeAccount[] }>('/api/accounts')
      .then(async data => {
        if (!activeRef.current) return;
        setEmployer(data.employer);
        setEmployees(data.employees);
        const bals = await Promise.all(
          data.employees.map(e => apiFetch<BalanceInfo>(`/api/balance?address=${e.address}`))
        );
        if (!activeRef.current) return;
        const map: Record<string, BalanceInfo> = {};
        for (const b of bals) map[b.address] = b;
        setBalances(map);
      })
      .finally(() => { if (activeRef.current) setBooting(false); });
    return () => { activeRef.current = false; };
  }, []);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setTxPhase('sending');
    setTxError(null);
    try {
      await fn();
      if (activeRef.current) {
        setTxPhase('done');
        setTimeout(() => { if (activeRef.current) setTxPhase('idle'); }, 3000);
      }
    } catch (err) {
      if (!activeRef.current) return;
      setTxError(err instanceof Error ? err.message : String(err));
      setTxPhase('error');
      setTimeout(() => { if (activeRef.current) setTxPhase('idle'); }, 6000);
    }
  }, []);

  const paySalary = useCallback((employeeAddress: string, amount: string) =>
    run(async () => {
      const balance = await apiFetch<BalanceInfo>('/api/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: employeeAddress, amount }),
      });
      if (activeRef.current) setBalances(prev => ({ ...prev, [balance.address]: balance }));
    }),
    [run],
  );

  const claimSalary = useCallback((employeeAddress: string) =>
    run(async () => {
      const balance = await apiFetch<BalanceInfo>('/api/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: employeeAddress }),
      });
      if (activeRef.current) setBalances(prev => ({ ...prev, [balance.address]: balance }));
    }),
    [run],
  );

  return (
    <Ctx.Provider value={{ employer, employees, balances, booting, txPhase, txError, paySalary, claimSalary, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

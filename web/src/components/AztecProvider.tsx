'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

export type TxPhase = 'idle' | 'sending' | 'done' | 'error';

export type EmployeeAccount = {
  name: string;
  address: string;
};

export type BalanceInfo = {
  address: string;
  noteBalance: string;
  noteCount: string;
  tokenBalance: string;
};

export type PreferenceInfo = {
  address: string;
  preferToken: boolean;
  changesUsed: number;
  periodStart: number;
};

type PayrollCtx = {
  employer: string | null;
  employerTokenBalance: string;
  employees: EmployeeAccount[];
  balances: Record<string, BalanceInfo>;
  preferences: Record<string, PreferenceInfo>;
  booting: boolean;
  txPhase: TxPhase;
  txError: string | null;
  paySalary: (employeeAddress: string, amount: string, preferToken: boolean) => Promise<void>;
  claimSalary: (employeeAddress: string) => Promise<void>;
  setPreference: (employeeAddress: string, preferToken: boolean) => Promise<void>;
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
  const [employerTokenBalance, setEmployerTokenBalance] = useState('...');
  const [employees, setEmployees] = useState<EmployeeAccount[]>([]);
  const [balances, setBalances] = useState<Record<string, BalanceInfo>>({});
  const [preferences, setPreferences] = useState<Record<string, PreferenceInfo>>({});
  const [booting, setBooting] = useState(true);
  const [txPhase, setTxPhase] = useState<TxPhase>('idle');
  const [txError, setTxError] = useState<string | null>(null);
  const activeRef = useRef(false);

  const refreshEmployerBalance = useCallback(async (employerAddr: string) => {
    const data = await apiFetch<BalanceInfo>(`/api/balance?address=${employerAddr}`);
    if (activeRef.current) setEmployerTokenBalance(data.tokenBalance);
  }, []);

  const refresh = useCallback(async (address?: string) => {
    const addrs = address ? [address] : employees.map(e => e.address);
    const [bals, prefs] = await Promise.all([
      Promise.all(addrs.map(a => apiFetch<BalanceInfo>(`/api/balance?address=${a}`))),
      Promise.all(addrs.map(a => apiFetch<PreferenceInfo>(`/api/preference?address=${a}`))),
    ]);
    if (!activeRef.current) return;
    setBalances(prev => {
      const next = { ...prev };
      for (const b of bals) next[b.address] = b;
      return next;
    });
    setPreferences(prev => {
      const next = { ...prev };
      for (const p of prefs) next[p.address] = p;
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

        const [bals, prefs, employerBal] = await Promise.all([
          Promise.all(data.employees.map(e => apiFetch<BalanceInfo>(`/api/balance?address=${e.address}`))),
          Promise.all(data.employees.map(e => apiFetch<PreferenceInfo>(`/api/preference?address=${e.address}`))),
          apiFetch<BalanceInfo>(`/api/balance?address=${data.employer}`),
        ]);
        if (!activeRef.current) return;

        const balMap: Record<string, BalanceInfo> = {};
        for (const b of bals) balMap[b.address] = b;
        setBalances(balMap);

        const prefMap: Record<string, PreferenceInfo> = {};
        for (const p of prefs) prefMap[p.address] = p;
        setPreferences(prefMap);

        setEmployerTokenBalance(employerBal.tokenBalance);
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

  const paySalary = useCallback((employeeAddress: string, amount: string, preferToken: boolean) =>
    run(async () => {
      const balance = await apiFetch<BalanceInfo>('/api/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: employeeAddress, amount, preferToken }),
      });
      if (activeRef.current) {
        setBalances(prev => ({ ...prev, [balance.address]: balance }));
        if (employer) refreshEmployerBalance(employer);
      }
    }),
    [run, employer, refreshEmployerBalance],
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

  const setPreference = useCallback((employeeAddress: string, preferToken: boolean) =>
    run(async () => {
      const pref = await apiFetch<PreferenceInfo>('/api/preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employee: employeeAddress, preferToken }),
      });
      if (activeRef.current) setPreferences(prev => ({ ...prev, [pref.address]: pref }));
    }),
    [run],
  );

  return (
    <Ctx.Provider value={{
      employer, employerTokenBalance, employees, balances, preferences,
      booting, txPhase, txError,
      paySalary, claimSalary, setPreference, refresh,
    }}>
      {children}
    </Ctx.Provider>
  );
}

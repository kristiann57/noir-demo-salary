'use client';

type Role = 'employer' | 'employee';

export function RoleToggle({ role, onChange }: { role: Role; onChange: (r: Role) => void }) {
  return (
    <div className="flex rounded border border-zinc-800 overflow-hidden text-[11px] tracking-widest uppercase">
      {(['employer', 'employee'] as Role[]).map(r => (
        <button
          key={r}
          onClick={() => onChange(r)}
          className={`px-5 py-1.5 transition-colors ${
            role === r
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'text-zinc-600 hover:text-zinc-400'
          }`}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

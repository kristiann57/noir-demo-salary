import { NextResponse } from 'next/server';
import { getPayroll } from '@/lib/aztec';

export async function GET() {
  const state = await getPayroll();
  return NextResponse.json({
    employer: state.employer.toString(),
    employees: state.employees.map(e => ({
      name: e.name,
      address: e.address.toString(),
    })),
  });
}

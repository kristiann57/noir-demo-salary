import { NextRequest, NextResponse } from 'next/server';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { getPayroll } from '@/lib/aztec';

export async function POST(req: NextRequest) {
  const { employee } = await req.json() as { employee: string };
  if (!employee) throw new Error('employee required');

  const state = await getPayroll();
  const employeeAddr = AztecAddress.fromString(employee);

  await state.contract.methods
    .claim_salary()
    .send({ from: employeeAddr });

  return NextResponse.json({ address: employee, total: '0', count: '0' });
}

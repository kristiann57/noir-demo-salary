import { NextRequest, NextResponse } from 'next/server';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { Fr } from '@aztec/aztec.js/fields';
import { getPayroll, readBalance } from '@/lib/aztec';

export async function POST(req: NextRequest) {
  const { employee, amount } = await req.json() as { employee: string; amount: string };
  if (!employee || !amount) throw new Error('employee and amount required');

  const state = await getPayroll();
  const employeeAddr = AztecAddress.fromString(employee);
  const amountField = Fr.fromString(amount);

  await state.contract.methods
    .pay_salary(employeeAddr, amountField)
    .send({ from: state.employer });

  const balance = await readBalance(state, employeeAddr);
  return NextResponse.json({ address: employee, ...balance });
}

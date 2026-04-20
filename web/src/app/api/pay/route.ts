import { NextRequest, NextResponse } from 'next/server';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { getPayroll, readBalance, payAsNote, payAsToken } from '@/lib/aztec';

export async function POST(req: NextRequest) {
  const { employee, amount, preferToken } = await req.json() as {
    employee: string;
    amount: string;
    preferToken: boolean;
  };
  if (!employee || !amount) throw new Error('employee and amount required');

  const state = await getPayroll();
  const employeeAddr = AztecAddress.fromString(employee);
  const amountBig = BigInt(amount);

  if (preferToken) {
    await payAsToken(state, employeeAddr, amountBig);
  } else {
    await payAsNote(state, employeeAddr, amountBig);
  }

  const balance = await readBalance(state, employeeAddr);
  return NextResponse.json({ address: employee, ...balance });
}

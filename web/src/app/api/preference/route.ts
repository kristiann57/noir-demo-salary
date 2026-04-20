import { NextRequest, NextResponse } from 'next/server';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { getPayroll, readPreference } from '@/lib/aztec';

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address');
  if (!address) throw new Error('address query param required');

  const state = await getPayroll();
  const pref = await readPreference(state, AztecAddress.fromString(address));
  return NextResponse.json({ address, ...pref });
}

export async function POST(req: NextRequest) {
  const { employee, preferToken } = await req.json() as {
    employee: string;
    preferToken: boolean;
  };
  if (!employee || preferToken === undefined) throw new Error('employee and preferToken required');

  const state = await getPayroll();
  const employeeAddr = AztecAddress.fromString(employee);

  await state.contract.methods
    .set_preference(preferToken)
    .send({ from: employeeAddr });

  const pref = await readPreference(state, employeeAddr);
  return NextResponse.json({ address: employee, ...pref });
}

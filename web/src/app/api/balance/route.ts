import { NextRequest, NextResponse } from 'next/server';
import { AztecAddress } from '@aztec/aztec.js/addresses';
import { getPayroll, readBalance } from '@/lib/aztec';

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get('address');
  if (!address) throw new Error('address query param required');

  const state = await getPayroll();
  const owner = AztecAddress.fromString(address);
  const balance = await readBalance(state, owner);

  return NextResponse.json({ address, ...balance });
}

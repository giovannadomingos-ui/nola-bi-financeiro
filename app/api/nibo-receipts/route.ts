import { NextResponse } from 'next/server';
import type { NiboReceipt } from '@/lib/types';

const BASE = 'https://api.nibo.com.br/empresas/v1/receipts';

async function fetchAll(): Promise<NiboReceipt[]> {
  const token = process.env.NIBO_API_TOKEN;
  if (!token) throw new Error('NIBO_API_TOKEN not set');
  const all: NiboReceipt[] = [];
  let skip = 0;
  let more = true;
  while (more) {
    const r = await fetch(
      `${BASE}?$top=500&$skip=${skip}&$orderby=date desc`,
      { headers: { ApiToken: token, Accept: 'application/json' }, next: { revalidate: 300 } },
    );
    if (!r.ok) throw new Error(`Nibo Receipts ${r.status}: ${await r.text()}`);
    const d = await r.json();
    const items = d.items || d.value || d || [];
    all.push(...items);
    more = items.length === 500;
    skip += 500;
    if (skip > 20000) break; // safety limit
  }
  return all;
}

export async function GET() {
  try {
    const items = await fetchAll();
    return NextResponse.json({ items, total: items.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

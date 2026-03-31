import { NextResponse } from 'next/server';
import type { HubSpotDeal } from '@/lib/types';

async function fetchAll(): Promise<HubSpotDeal[]> {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;
  const pid = process.env.HUBSPOT_PIPELINE_CS || '862371086';
  if (!token) throw new Error('HUBSPOT_ACCESS_TOKEN not set');
  const all: HubSpotDeal[] = [];
  let after: string | undefined;
  let p = 0;
  do {
    const body: any = {
      filterGroups: [{ filters: [{ propertyName: 'pipeline', operator: 'EQ', value: pid }] }],
      properties: [
        'dealname', 'dealstage', 'closedate',
        'data_de_inicio_da_cobranca', 'financeiro_mensalidade',
        'qual_parceiro', 'financeiro_pagante', 'cnpj',
        'cs_link_nibo',           // [CS] link nibo
        'hs_date_entered_dealstage', // data de entrada na etapa atual
      ],
      limit: 100,
    };
    if (after) body.after = after;
    const r = await fetch('https://api.hubapi.com/crm/v3/objects/deals/search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      next: { revalidate: 600 },
    });
    if (!r.ok) throw new Error(`HubSpot ${r.status}: ${await r.text()}`);
    const d = await r.json();
    all.push(...d.results);
    after = d.paging?.next?.after;
    p++;
  } while (after && p < 50);
  return all;
}

export async function GET() {
  try {
    const deals = await fetchAll();
    return NextResponse.json({ deals, total: deals.length });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

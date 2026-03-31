import { NextResponse } from 'next/server';

const BASE = 'https://api.nibo.com.br/empresas/v1/schedules/credit';

export async function GET() {
  const token = process.env.NIBO_API_TOKEN;
  if (!token) return NextResponse.json({ error: 'No token' }, { status: 500 });

  try {
    // Fetch all pages
    const all: any[] = [];
    let skip = 0;
    let more = true;
    while (more) {
      const r = await fetch(`${BASE}?$top=500&$skip=${skip}&$orderby=dueDate desc`, {
        headers: { ApiToken: token, Accept: 'application/json' },
      });
      if (!r.ok) throw new Error(`Nibo ${r.status}`);
      const d = await r.json();
      const items = d.items || d.value || d || [];
      all.push(...items);
      more = items.length === 500;
      skip += 500;
      if (skip > 15000) break;
    }

    // Filter: only paid + description contains "MENSALIDADE NOLA" + no writeOff + not cancelled
    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const mensalidadeNola = all.filter((item: any) => {
      if (!item.isPaid) return false;
      if (item.paidValue <= 0) return false;
      if (item.writeOffDate) return false;
      if (item.collectionStatus?.code === -1) return false;
      const desc = (item.description || '').toUpperCase();
      if (desc.includes('BPO')) return false;
      if (!desc.includes('MENSALIDADE NOLA')) return false;
      return true;
    });

    // Filter to current month by updateDate
    const thisMonth = mensalidadeNola.filter((item: any) => {
      const ud = item.updateDate || '';
      return ud.startsWith(monthStr);
    });

    // Check for duplicate scheduleIds
    const idCount = new Map<number, number>();
    for (const item of thisMonth) {
      const id = item.scheduleId;
      idCount.set(id, (idCount.get(id) || 0) + 1);
    }
    const duplicateIds = [...idCount.entries()].filter(([, count]) => count > 1);

    // Dedup by scheduleId
    const seen = new Set<number>();
    const deduped: any[] = [];
    for (const item of thisMonth) {
      if (seen.has(item.scheduleId)) continue;
      seen.add(item.scheduleId);
      deduped.push(item);
    }

    // Also check: maybe some have same data but different scheduleId
    // Create composite key: cnpj + description + dueDate + paidValue
    const compositeCount = new Map<string, any[]>();
    for (const item of deduped) {
      const cnpj = (item.stakeholder?.cpfCnpj || '').replace(/[^0-9]/g, '');
      const key = `${cnpj}|${item.description}|${item.dueDate}|${item.paidValue}`;
      if (!compositeCount.has(key)) compositeCount.set(key, []);
      compositeCount.get(key)!.push(item);
    }
    const compositedupes = [...compositeCount.entries()]
      .filter(([, items]) => items.length > 1)
      .map(([key, items]) => ({
        key,
        count: items.length,
        scheduleIds: items.map((i: any) => i.scheduleId),
        paidValues: items.map((i: any) => i.paidValue),
      }));

    const totalBeforeDedup = thisMonth.reduce((s: number, i: any) => s + i.paidValue, 0);
    const totalAfterDedupById = deduped.reduce((s: number, i: any) => s + i.paidValue, 0);

    // Dedup by composite key too
    const seenComposite = new Set<string>();
    const dedupedComposite: any[] = [];
    for (const item of thisMonth) {
      const cnpj = (item.stakeholder?.cpfCnpj || '').replace(/[^0-9]/g, '');
      const key = `${cnpj}|${item.description}|${item.dueDate}|${item.paidValue}`;
      if (seenComposite.has(key)) continue;
      seenComposite.add(key);
      dedupedComposite.push(item);
    }
    const totalAfterDedupByComposite = dedupedComposite.reduce((s: number, i: any) => s + i.paidValue, 0);

    // Client breakdown
    const byClient = new Map<string, { name: string; before: number; beforeCount: number; after: number; afterCount: number }>();
    for (const item of thisMonth) {
      const cnpj = (item.stakeholder?.cpfCnpj || '').replace(/[^0-9]/g, '');
      const name = item.stakeholder?.name || '?';
      if (!byClient.has(cnpj)) byClient.set(cnpj, { name, before: 0, beforeCount: 0, after: 0, afterCount: 0 });
      byClient.get(cnpj)!.before += item.paidValue;
      byClient.get(cnpj)!.beforeCount += 1;
    }
    for (const item of deduped) {
      const cnpj = (item.stakeholder?.cpfCnpj || '').replace(/[^0-9]/g, '');
      if (!byClient.has(cnpj)) continue;
      byClient.get(cnpj)!.after += item.paidValue;
      byClient.get(cnpj)!.afterCount += 1;
    }
    const auditTable = [...byClient.entries()].map(([cnpj, data]) => ({
      cliente: data.name,
      cnpj,
      registros_antes: data.beforeCount,
      registros_depois: data.afterCount,
      valor_antes: data.before,
      valor_depois: data.after,
      duplicidade: data.beforeCount !== data.afterCount,
    })).sort((a, b) => b.valor_depois - a.valor_depois);

    return NextResponse.json({
      summary: {
        total_nibo_raw: all.length,
        total_mensalidade_nola_all: mensalidadeNola.length,
        total_this_month_before_dedup: thisMonth.length,
        total_this_month_after_dedup_by_scheduleId: deduped.length,
        total_this_month_after_dedup_by_composite: dedupedComposite.length,
        valor_before_dedup: totalBeforeDedup,
        valor_after_dedup_by_scheduleId: totalAfterDedupById,
        valor_after_dedup_by_composite: totalAfterDedupByComposite,
        target_value: 97651.29,
        diff_scheduleId: totalAfterDedupById - 97651.29,
        diff_composite: totalAfterDedupByComposite - 97651.29,
      },
      duplicate_scheduleIds: duplicateIds,
      composite_duplicates: compositedupes,
      audit_table: auditTable,
      // Sample of first 5 records for inspection
      sample_records: thisMonth.slice(0, 5).map((i: any) => ({
        scheduleId: i.scheduleId,
        description: i.description,
        stakeholder: i.stakeholder?.name,
        cnpj: i.stakeholder?.cpfCnpj,
        paidValue: i.paidValue,
        openValue: i.openValue,
        dueDate: i.dueDate,
        updateDate: i.updateDate,
        accrualDate: i.accrualDate,
        isPaid: i.isPaid,
        collectionStatus: i.collectionStatus,
      })),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

import { format, differenceInDays, parseISO, startOfMonth, endOfMonth, startOfDay, addMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type {
  NiboSchedule, NiboReceipt, ProcessedTitle, ProcessedReceipt,
  ClientSummary, ReceivedClientSummary,
  AgingBracket, CollectionStatusLabel, InadimplenciaData, RecebidosData,
  VisaoGeralData, HubSpotDeal, HubSpotEnrichment, JotaJaClient, ActiveClient,
  PausadoClient, ControleClient,
} from './types';

// ═══════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════
export function normalizeCnpj(cnpj: string): string {
  let d = (cnpj || '').replace(/[^0-9]/g, '');
  if (d.length === 15) d = d.slice(0, 14);
  return d;
}
export function formatCnpj(cnpj: string): string {
  const d = normalizeCnpj(cnpj);
  if (d.length === 11) return `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}`; // CPF
  if (d.length !== 14) return cnpj;
  return `${d.slice(0,2)}.${d.slice(2,5)}.${d.slice(5,8)}/${d.slice(8,12)}-${d.slice(12)}`;
}
export function formatCurrency(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}
export function formatPercent(v: number): string { return `${v.toFixed(1)}%`; }

const DEAL_STAGE_MAP: Record<string, string> = {
  '1289241160': 'Iniciar implantação', '1288761240': 'Em implantação',
  '1289129500': 'Pausado (operacional)', '1288761243': 'Pausado (feature)',
  '1288761241': 'Em operação', '1289129499': 'Descontinuado',
  '1289129498': 'Aguardando Piloto', '1288761242': 'Churn',
};
const PAUSED_STAGES = ['1289129500', '1288761243'];
const EM_OPERACAO_STAGE = '1288761241';
const DESCONTINUADO_STAGE = '1289129499';
const CHURN_STAGE = '1288761242';

export function getDealStageName(s: string | undefined): string { return s ? (DEAL_STAGE_MAP[s] || s) : ''; }
export function getAgingBracket(d: number): AgingBracket {
  if (d <= 30) return '1-30'; if (d <= 60) return '31-60'; if (d <= 90) return '61-90'; return '90+';
}
export function isJotaJaTitle(desc: string): boolean {
  const d = (desc || '').toUpperCase(); return d.includes('JOTA') || d.includes('REPASSE');
}
export function isMensalidadeNola(desc: string): boolean {
  return (desc || '').toUpperCase().includes('MENSALIDADE NOLA');
}

// ═══════════════════════════════════════════════
// UNIT KEY
// For same-CNPJ multi-unit: group by CNPJ + description "base"
// Base = everything up to a dash+space or just "MENSALIDADE NOLA"
// If two receipts share the same CNPJ but have distinct description bases → counted as separate units
// ═══════════════════════════════════════════════
function getDescriptionBase(desc: string): string {
  const upper = (desc || '').toUpperCase().trim();
  // If it starts with MENSALIDADE NOLA, use the full description as unit key
  // This way "MENSALIDADE NOLA" alone vs "MENSALIDADE NOLA - UNID 2" are separate
  return upper;
}

export function buildUnitKey(cnpjNormalized: string, description: string): string {
  return `${cnpjNormalized}::${getDescriptionBase(description)}`;
}

function getCollectionStatusLabel(s: NiboSchedule): CollectionStatusLabel {
  const desc = (s.collectionStatus?.description || '').toLowerCase();
  const code = s.collectionStatus?.code;
  if (desc.includes('enviad') || desc.includes('cobran') || desc.includes('notific') || desc.includes('email') || desc.includes('lembrete') || (code && code > 0))
    return 'Cobrança Enviada';
  return 'Cobrança Não Enviada';
}

// ═══════════════════════════════════════════════
// FILTER RAW NIBO SCHEDULES
// ═══════════════════════════════════════════════
export function filterNiboSchedules(items: NiboSchedule[]): NiboSchedule[] {
  return items.filter(i => {
    if (i.openValue <= 0 && !i.isPaid) return false;
    if (i.isPaid && i.paidValue <= 0) return false;
    if (i.writeOffDate) return false;
    if (i.collectionStatus?.code === -1) return false;
    if ((i.description || '').toUpperCase().includes('BPO')) return false;
    return true;
  });
}

export function deduplicateByScheduleId(items: NiboSchedule[]): NiboSchedule[] {
  const seen = new Set<string>();
  const result: NiboSchedule[] = [];
  for (const item of items) {
    const id = String(item.scheduleId);
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(item);
  }
  return result;
}

export function processTitle(s: NiboSchedule): ProcessedTitle {
  const today = startOfDay(new Date());
  const due = parseISO(s.dueDate);
  const days = Math.max(0, differenceInDays(today, due));
  return {
    scheduleId: String(s.scheduleId),
    clientName: s.stakeholder?.name || 'Sem nome',
    cnpj: s.stakeholder?.cpfCnpj || '',
    cnpjNormalized: normalizeCnpj(s.stakeholder?.cpfCnpj || ''),
    description: s.description || '',
    openValue: s.openValue, paidValue: s.paidValue,
    isPaid: s.isPaid, dueDate: s.dueDate, accrualDate: s.accrualDate,
    updateDate: s.updateDate || null, daysOverdue: days,
    agingBracket: getAgingBracket(days),
    collectionStatus: s.collectionStatus?.description || '',
    collectionStatusCode: s.collectionStatus?.code || 0,
    collectionStatusLabel: getCollectionStatusLabel(s),
    category: s.category?.name || 'Outros',
    isJotaJa: isJotaJaTitle(s.description),
  };
}

// ═══════════════════════════════════════════════
// PROCESS RECEIPTS
// ═══════════════════════════════════════════════
export function filterReceipts(items: NiboReceipt[]): NiboReceipt[] {
  return items.filter(r => {
    if (r.isTransfer) return false;
    if (r.value <= 0) return false;
    return true;
  });
}

export function deduplicateReceipts(items: NiboReceipt[]): NiboReceipt[] {
  const seen = new Set<string>();
  const result: NiboReceipt[] = [];
  for (const item of items) {
    if (seen.has(item.entryId)) continue;
    seen.add(item.entryId);
    result.push(item);
  }
  return result;
}

export function processReceipt(r: NiboReceipt): ProcessedReceipt {
  const rawCnpj = (r.stakeholder as any)?.cpfCnpj || '';
  const cnpjNormalized = normalizeCnpj(rawCnpj);
  const desc = r.description || r.identifier || '';
  return {
    entryId: r.entryId,
    scheduleId: r.scheduleId,
    clientName: r.stakeholder?.name || 'Sem nome',
    cnpj: rawCnpj,
    cnpjNormalized,
    unitKey: buildUnitKey(cnpjNormalized || r.stakeholder?.name || '', desc),
    description: desc,
    value: r.value,
    date: r.date,
    accrualDate: r.accrualDate,
    isJotaJa: isJotaJaTitle(desc),
    isMensalidadeNola: isMensalidadeNola(desc),
  };
}

// ═══════════════════════════════════════════════
// HUBSPOT DEAL MAP (by normalized CNPJ)
// ═══════════════════════════════════════════════
export function buildDealMap(deals: HubSpotDeal[]): Map<string, HubSpotDeal> {
  const m = new Map<string, HubSpotDeal>();
  for (const d of deals) {
    const cnpj = normalizeCnpj(d.properties.cnpj || '');
    if (!cnpj || cnpj.length < 11) continue; // accept CPF (11) and CNPJ (14)
    const existing = m.get(cnpj);
    if (!existing) { m.set(cnpj, d); continue; }
    if ((d.properties.closedate || '') > (existing.properties.closedate || '')) m.set(cnpj, d);
  }
  return m;
}

function buildEnrichment(d: HubSpotDeal): HubSpotEnrichment {
  return {
    dealId: d.id,
    dealName: d.properties.dealname || '',
    etapa: getDealStageName(d.properties.dealstage),
    fechamento: d.properties.closedate || null,
    inicioCobranca: d.properties.data_de_inicio_da_cobranca || null,
    mensalidade: d.properties.financeiro_mensalidade ? parseFloat(d.properties.financeiro_mensalidade) : null,
    statusPagamento: d.properties.financeiro_pagante || null,
    parceiro: d.properties.qual_parceiro || null,
    dealLink: `https://app.hubspot.com/contacts/47183465/record/0-3/${d.id}`,
    niboLink: d.properties.cs_link_nibo || null,
  };
}

// ═══════════════════════════════════════════════
// INADIMPLÊNCIA
// ═══════════════════════════════════════════════
export function groupByClient(titles: ProcessedTitle[], allProcessed: ProcessedTitle[], dealMap: Map<string, HubSpotDeal>): ClientSummary[] {
  const map = new Map<string, ProcessedTitle[]>();
  for (const t of titles) { const k = t.cnpjNormalized || t.clientName; if (!map.has(k)) map.set(k, []); map.get(k)!.push(t); }

  const clients: ClientSummary[] = [];
  for (const [key, group] of map) {
    const first = group[0];
    const totalOpen = group.reduce((s, t) => s + t.openValue, 0);
    const maxDays = Math.max(...group.map(t => t.daysOverdue));
    const months = [...new Set(group.map(t => format(parseISO(t.dueDate), 'MMM/yy', { locale: ptBR })))];
    const hasCobranca = group.some(t => t.collectionStatusLabel === 'Cobrança Enviada');
    const clientAll = allProcessed.filter(t => (t.cnpjNormalized || t.clientName) === key);
    const paid = clientAll.filter(t => t.isPaid && !t.isJotaJa);
    const totalPaid = paid.reduce((s, t) => s + t.paidValue, 0);
    const lastPaid = paid.filter(t => t.updateDate).sort((a, b) => (b.updateDate || '').localeCompare(a.updateDate || ''))[0]?.updateDate || null;
    const deal = dealMap.get(first.cnpjNormalized);
    const hs = deal ? buildEnrichment(deal) : undefined;
    clients.push({
      clientName: first.clientName, displayName: hs?.dealName || first.clientName,
      cnpj: first.cnpj, cnpjNormalized: first.cnpjNormalized,
      totalOpen, titleCount: group.length, pendingMonths: months,
      maxDaysOverdue: maxDays, agingBracket: getAgingBracket(maxDays),
      collectionStatusLabel: hasCobranca ? 'Cobrança Enviada' : 'Cobrança Não Enviada',
      isJotaJa: group.some(t => t.isJotaJa), titles: group,
      totalPaid, lastPaidDate: lastPaid, hubspot: hs,
    });
  }
  return clients.sort((a, b) => b.totalOpen - a.totalOpen);
}

export function buildInadimplenciaData(allClients: ClientSummary[]): InadimplenciaData {
  const clients = allClients.filter(c => !c.isJotaJa);
  const tot = clients.reduce((s, c) => s + c.totalOpen, 0);
  const qty = clients.length;
  const sem = clients.filter(c => c.collectionStatusLabel === 'Cobrança Não Enviada').length;

  const bm: Record<string, { value: number; count: number }> = { '1-30': { value: 0, count: 0 }, '31-60': { value: 0, count: 0 }, '61-90': { value: 0, count: 0 }, '90+': { value: 0, count: 0 } };
  for (const c of clients) { bm[c.agingBracket].value += c.totalOpen; bm[c.agingBracket].count += 1; }
  const byAgingBracket = Object.entries(bm).map(([b, d]) => ({ bracket: b, ...d }));

  const mm = new Map<string, { value: number; count: number }>();
  for (const c of clients) for (const t of c.titles) {
    const k = format(parseISO(t.dueDate), 'yyyy-MM');
    if (!mm.has(k)) mm.set(k, { value: 0, count: 0 }); mm.get(k)!.value += t.openValue; mm.get(k)!.count += 1;
  }
  const byMonth = [...mm.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, d]) => ({ month: format(parseISO(k + '-01'), 'MMM/yy', { locale: ptBR }), monthKey: k, ...d }));

  const sm = new Map<string, { value: number; count: number }>();
  for (const c of clients) { const l = c.collectionStatusLabel; if (!sm.has(l)) sm.set(l, { value: 0, count: 0 }); sm.get(l)!.value += c.totalOpen; sm.get(l)!.count += 1; }
  const byCollectionStatus = [...sm.entries()].map(([s, d]) => ({ status: s, ...d }));

  return { scorecards: { totalInadimplente: tot, qtdClientes: qty, ticketMedio: qty ? tot / qty : 0, pctCobrancaNaoEnviada: qty ? (sem / qty) * 100 : 0, qtdSemCobranca: sem }, byAgingBracket, byMonth, byCollectionStatus, clients };
}

// ═══════════════════════════════════════════════
// RECEBIDOS — uses RECEIPTS endpoint
// Groups by unitKey (CNPJ + description) to handle:
// 1. Same name, different CNPJ → different CNPJ → different key ✓
// 2. Same CNPJ, different units → different description → different key ✓
// 3. CPF clients → treated the same as CNPJ ✓
// ═══════════════════════════════════════════════
export function buildRecebidosData(allReceipts: ProcessedReceipt[], dealMap: Map<string, HubSpotDeal>): RecebidosData {
  const now = new Date();
  const todayStart = startOfDay(now);
  const ms = startOfMonth(now);
  const me = endOfMonth(now);

  const mensalidadeReceipts = allReceipts.filter(r => r.isMensalidadeNola && !r.isJotaJa);

  const paidThisMonth = mensalidadeReceipts.filter(r => {
    const d = parseISO(r.date);
    return d >= ms && d <= me;
  });

  const paidToday = paidThisMonth.filter(r => startOfDay(parseISO(r.date)).getTime() === todayStart.getTime());
  const totMes = paidThisMonth.reduce((s, r) => s + r.value, 0);

  // By competência
  const cm = new Map<string, number>();
  for (const r of paidThisMonth) {
    const k = format(parseISO(r.accrualDate), 'yyyy-MM');
    cm.set(k, (cm.get(k) || 0) + r.value);
  }
  const byCompetencia = [...cm.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => ({ month: format(parseISO(k + '-01'), 'MMM/yy', { locale: ptBR }), monthKey: k, value: v }));

  // By day of month
  const dm = new Map<number, number>();
  const dayReceiptsMap: Record<number, ProcessedReceipt[]> = {};
  for (const r of paidThisMonth) {
    const d = parseISO(r.date).getDate();
    dm.set(d, (dm.get(d) || 0) + r.value);
    if (!dayReceiptsMap[d]) dayReceiptsMap[d] = [];
    dayReceiptsMap[d].push(r);
  }
  let cum = 0;
  const byDayOfMonth = Array.from({ length: now.getDate() }, (_, i) => {
    const d = i + 1; const v = dm.get(d) || 0; cum += v;
    return { day: d, value: v, cumulative: cum };
  });

  // Group by unitKey (CNPJ + description base)
  // This correctly handles:
  // - Bruno Garcia × 5: same name, 5 different CNPJs → 5 different unitKeys
  // - Docci Café × 2: same CNPJ, "MENSALIDADE NOLA" vs "MENSALIDADE NOLA - UNID 2" → 2 different unitKeys
  const clientMap = new Map<string, ProcessedReceipt[]>();
  for (const r of paidThisMonth) {
    if (!clientMap.has(r.unitKey)) clientMap.set(r.unitKey, []);
    clientMap.get(r.unitKey)!.push(r);
  }

  // All-time paid per unitKey
  const allTimePaid = new Map<string, { total: number; count: number }>();
  for (const r of mensalidadeReceipts) {
    if (!allTimePaid.has(r.unitKey)) allTimePaid.set(r.unitKey, { total: 0, count: 0 });
    allTimePaid.get(r.unitKey)!.total += r.value;
    allTimePaid.get(r.unitKey)!.count += 1;
  }

  const clientsMonth: ReceivedClientSummary[] = [...clientMap.entries()].map(([key, receipts]) => {
    const f = receipts[0];
    const deal = dealMap.get(f.cnpjNormalized);
    const hs = deal ? buildEnrichment(deal) : undefined;
    const ap = allTimePaid.get(key) || { total: 0, count: 0 };
    return {
      clientName: f.clientName,
      displayName: hs?.dealName || f.clientName,
      cnpj: f.cnpj,
      cnpjNormalized: f.cnpjNormalized,
      unitKey: key,
      totalPaidMonth: receipts.reduce((s, r) => s + r.value, 0),
      titleCount: receipts.length,
      receipts,
      totalPaidAllTime: ap.total,
      paidReceiptCountAllTime: ap.count,
      hubspot: hs,
    };
  }).sort((a, b) => b.totalPaidMonth - a.totalPaidMonth);

  return {
    scorecards: {
      totalRecebidoMes: totMes,
      ticketMedio: paidThisMonth.length ? totMes / paidThisMonth.length : 0,
      recebidosHoje: paidToday.reduce((s, r) => s + r.value, 0),
      qtdTitulosHoje: paidToday.length,
      qtdClientesMes: clientMap.size, // count of distinct units (CNPJ+desc)
    },
    byCompetencia,
    byDayOfMonth,
    receiptsHoje: paidToday,
    receiptsMonth: paidThisMonth.sort((a, b) => b.date.localeCompare(a.date)),
    clientsMonth,
    receiptsByDay: dayReceiptsMap,
    allReceipts: mensalidadeReceipts,
  };
}

// ═══════════════════════════════════════════════
// VISÃO GERAL
// ═══════════════════════════════════════════════
export function buildVisaoGeralData(
  inad: InadimplenciaData, rec: RecebidosData,
  jotaTitles: ProcessedTitle[], allTitles: ProcessedTitle[],
  dealMap: Map<string, HubSpotDeal>, deals: HubSpotDeal[],
  allReceipts: ProcessedReceipt[],
): VisaoGeralData {
  // Jota Já — now with dealLink, niboLink, etapa
  const jm = new Map<string, { name: string; cnpj: string; total: number; count: number; deal?: HubSpotDeal }>();
  for (const t of jotaTitles) {
    const k = t.cnpjNormalized || t.clientName;
    if (!jm.has(k)) jm.set(k, { name: t.clientName, cnpj: t.cnpj, total: 0, count: 0, deal: dealMap.get(t.cnpjNormalized) });
    const e = jm.get(k)!; e.total += t.openValue; e.count += 1;
  }
  const jotaJaClients: JotaJaClient[] = [...jm.values()].map(j => ({
    clientName: j.name, cnpj: j.cnpj, totalOpen: j.total, titleCount: j.count,
    dealLink: j.deal ? `https://app.hubspot.com/contacts/47183465/record/0-3/${j.deal.id}` : undefined,
    niboLink: j.deal?.properties.cs_link_nibo || null,
    etapa: j.deal ? getDealStageName(j.deal.properties.dealstage) : undefined,
  })).sort((a, b) => b.totalOpen - a.totalOpen);

  // Active clients
  const acm = new Map<string, { name: string; cnpj: string }>();
  for (const t of allTitles) {
    if (!t.isPaid && t.openValue > 0 && t.cnpjNormalized && !t.isJotaJa)
      if (!acm.has(t.cnpjNormalized)) acm.set(t.cnpjNormalized, { name: t.clientName, cnpj: t.cnpj });
  }
  const activeClients: ActiveClient[] = [...acm.entries()].map(([n, i]) => {
    const d = dealMap.get(n);
    return { clientName: i.name, displayName: d?.properties.dealname || i.name, cnpj: i.cnpj, hubspot: d ? buildEnrichment(d) : undefined };
  }).sort((a, b) => a.displayName.localeCompare(b.displayName));

  // Pausados
  const pausadoMap = new Map<string, PausadoClient>();
  for (const d of deals) {
    if (PAUSED_STAGES.includes(d.properties.dealstage || '')) {
      const cnpj = normalizeCnpj(d.properties.cnpj || '');
      const key = cnpj || d.id;
      pausadoMap.set(key, {
        name: d.properties.dealname || '',
        cnpj: d.properties.cnpj || '',
        dealStage: getDealStageName(d.properties.dealstage),
        statusPagamento: d.properties.financeiro_pagante || '—',
        pauseSource: 'dealstage',
        dealLink: `https://app.hubspot.com/contacts/47183465/record/0-3/${d.id}`,
        niboLink: d.properties.cs_link_nibo || null,
        pauseDate: d.properties.closedate || d.properties.hs_date_entered_dealstage || null,
      });
    }
  }
  for (const d of deals) {
    const fp = (d.properties.financeiro_pagante || '').toLowerCase();
    if (fp === 'pausado' || fp.includes('pausado')) {
      const cnpj = normalizeCnpj(d.properties.cnpj || '');
      const key = cnpj || d.id;
      const existing = pausadoMap.get(key);
      if (existing) {
        existing.pauseSource = 'both';
        existing.statusPagamento = d.properties.financeiro_pagante || '—';
      } else {
        pausadoMap.set(key, {
          name: d.properties.dealname || '',
          cnpj: d.properties.cnpj || '',
          dealStage: getDealStageName(d.properties.dealstage),
          statusPagamento: d.properties.financeiro_pagante || 'Pausado',
          pauseSource: 'financeiro_pagante',
          dealLink: `https://app.hubspot.com/contacts/47183465/record/0-3/${d.id}`,
          niboLink: d.properties.cs_link_nibo || null,
          pauseDate: d.properties.closedate || d.properties.hs_date_entered_dealstage || null,
        });
      }
    }
  }
  const clientesPausados = [...pausadoMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  // Upcoming billing
  const nextMonth = addMonths(startOfMonth(new Date()), 1);
  const nextMonthKey = format(nextMonth, 'yyyy-MM');
  const upcomingBilling = deals.filter(d => {
    const ic = d.properties.data_de_inicio_da_cobranca;
    if (!ic) return false;
    try { return format(parseISO(ic), 'yyyy-MM') === nextMonthKey; } catch { return false; }
  }).map(d => ({
    name: d.properties.dealname || '', cnpj: d.properties.cnpj || '',
    inicioCobranca: d.properties.data_de_inicio_da_cobranca!,
    mensalidade: d.properties.financeiro_mensalidade ? parseFloat(d.properties.financeiro_mensalidade) : null,
    dealLink: `https://app.hubspot.com/contacts/47183465/record/0-3/${d.id}`,
  }));

  // ═══════════════════════════════════════════════
  // CONTROLE — Em Operação, Descontinuados, Churns
  // cobradoNibo = has any mensalidade nola receipt in last 45 days
  // ═══════════════════════════════════════════════
  const now = new Date();
  const cutoff45 = new Date(now); cutoff45.setDate(cutoff45.getDate() - 45);
  const recentlyCobradoCnpjs = new Set<string>();
  for (const r of allReceipts) {
    if (r.isMensalidadeNola && !r.isJotaJa) {
      try {
        const d = parseISO(r.date);
        if (d >= cutoff45) recentlyCobradoCnpjs.add(r.cnpjNormalized);
      } catch { /* skip */ }
    }
  }

  function buildControleList(stageId: string): ControleClient[] {
    return deals
      .filter(d => d.properties.dealstage === stageId)
      .map(d => {
        const cnpj = normalizeCnpj(d.properties.cnpj || '');
        return {
          name: d.properties.dealname || '',
          cnpj: d.properties.cnpj || '',
          dealStage: getDealStageName(d.properties.dealstage),
          dealLink: `https://app.hubspot.com/contacts/47183465/record/0-3/${d.id}`,
          niboLink: d.properties.cs_link_nibo || null,
          cobradoNibo: cnpj ? recentlyCobradoCnpjs.has(cnpj) : false,
          changeDate: d.properties.hs_date_entered_dealstage || d.properties.closedate || null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  const controleEmOperacao = buildControleList(EM_OPERACAO_STAGE);
  const controleDescontinuados = buildControleList(DESCONTINUADO_STAGE);
  const controleChurns = buildControleList(CHURN_STAGE);

  return {
    totalInadimplente: inad.scorecards.totalInadimplente,
    qtdClientesInadimplentes: inad.scorecards.qtdClientes,
    ticketMedioInadimplencia: inad.scorecards.ticketMedio,
    pctCobrancaNaoEnviada: inad.scorecards.pctCobrancaNaoEnviada,
    totalRecebidoMes: rec.scorecards.totalRecebidoMes,
    ticketMedioRecebidos: rec.scorecards.ticketMedio,
    recebidosHoje: rec.scorecards.recebidosHoje,
    totalClientesPagantes: acm.size,
    activeClients, clientesPausados,
    jotaJaClients, qtdJotaJa: jotaJaClients.length,
    totalJotaJa: jotaJaClients.reduce((s, j) => s + j.totalOpen, 0),
    upcomingBilling,
    controleEmOperacao, controleDescontinuados, controleChurns,
  };
}

'use client';
import { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, Cell } from 'recharts';
import { TrendingUp, DollarSign, Calendar, Users, ArrowUpRight, X } from 'lucide-react';
import { useDashboard } from '../layout';
import Scorecard from '@/components/Scorecard';
import ChartCard from '@/components/ChartCard';
import ClientDetail from '@/components/ClientDetail';
import { SkeletonScorecard, SkeletonCard, SkeletonTable } from '@/components/Skeleton';
import { formatCurrency, formatCnpj } from '@/lib/utils';
import { format, parseISO } from 'date-fns';
import type { ReceivedClientSummary, ProcessedReceipt } from '@/lib/types';

export default function RecebidosPage() {
  const { recebidos, loading } = useDashboard();
  const [search, setSearch] = useState('');
  const [sel, setSel] = useState<ReceivedClientSummary | null>(null);
  const [filterComp, setFilterComp] = useState<string | null>(null);
  const [filterDay, setFilterDay] = useState<number | null>(null);

  // Receipts shown in the day panel (when a day is selected)
  const dayReceipts: ProcessedReceipt[] = useMemo(() => {
    if (!recebidos || !filterDay) return [];
    return recebidos.receiptsByDay[filterDay] || [];
  }, [recebidos, filterDay]);

  const filtered = useMemo(() => {
    if (!recebidos) return [];
    let c = recebidos.clientsMonth;
    if (search.trim()) { const t = search.toLowerCase(); c = c.filter(x => x.displayName.toLowerCase().includes(t) || x.clientName.toLowerCase().includes(t) || x.cnpj.includes(t)); }
    if (filterComp) { c = c.filter(x => x.receipts.some(r => { const k = format(parseISO(r.accrualDate), 'yyyy-MM'); return k === filterComp; })); }
    if (filterDay) { c = c.filter(x => x.receipts.some(r => parseISO(r.date).getDate() === filterDay)); }
    return c;
  }, [recebidos, search, filterComp, filterDay]);

  const filteredSc = useMemo(() => {
    const tot = filtered.reduce((s, c) => s + c.totalPaidMonth, 0);
    return { total: tot, qty: filtered.length, ticket: filtered.length ? tot / filtered.reduce((s, c) => s + c.titleCount, 0) : 0 };
  }, [filtered]);

  const hasF = filterComp || filterDay;
  const clearF = () => { setFilterComp(null); setFilterDay(null); };

  if (loading) return <div>
    <h1 className="font-bold text-[16px] text-zinc-900 mb-4">Contas Recebidas</h1>
    <div className="grid grid-cols-4 gap-3 mb-4 stagger">{[1, 2, 3, 4].map(i => <SkeletonScorecard key={i} />)}</div>
    <div className="grid grid-cols-2 gap-3 mb-4"><SkeletonCard /><SkeletonCard /></div>
    <SkeletonTable />
  </div>;
  if (!recebidos) return null;
  const { scorecards, byCompetencia, byDayOfMonth, receiptsHoje } = recebidos;

  return (<div>
    <div className="flex items-center justify-between mb-4">
      <h1 className="font-bold text-[16px] text-zinc-900 flex items-center gap-2">
        <TrendingUp size={18} className="text-emerald-500" /> Contas Recebidas
        <span className="text-[10px] font-normal text-zinc-400">(mensalidades Nola)</span>
      </h1>
      {hasF && <button onClick={clearF} className="text-[10px] font-medium text-[#E83B3B] px-2.5 py-1 rounded-lg bg-red-50">Limpar filtros</button>}
    </div>

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 stagger">
      <Scorecard title="Total Mês" value={formatCurrency(hasF ? filteredSc.total : scorecards.totalRecebidoMes)} icon={DollarSign} color="green" />
      <Scorecard title="Ticket Médio" value={formatCurrency(hasF ? filteredSc.ticket : scorecards.ticketMedio)} icon={ArrowUpRight} color="blue" />
      <Scorecard title="Recebidos Hoje" value={formatCurrency(scorecards.recebidosHoje)} subtitle={`${scorecards.qtdTitulosHoje} títulos`} icon={Calendar} color="amber" />
      <Scorecard title="Unidades (mês)" value={String(hasF ? filteredSc.qty : scorecards.qtdClientesMes)} subtitle="CNPJ + unidade" icon={Users} color="slate" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
      <ChartCard title="Por competência (clique para filtrar)">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={byCompetencia}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
            <XAxis dataKey="month" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ fontSize: 10, borderRadius: 8 }} />
            <Bar dataKey="value" radius={[3, 3, 0, 0]} cursor="pointer" onClick={d => setFilterComp(filterComp === d.monthKey ? null : d.monthKey)}>
              {byCompetencia.map(e => <Cell key={e.monthKey} fill="#22c55e" opacity={filterComp && filterComp !== e.monthKey ? .25 : 1} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title={filterDay ? `Acumulado — dia ${filterDay} selecionado (clique novamente para desmarcar)` : 'Acumulado por dia (clique para ver quem pagou)'}>
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={byDayOfMonth} onClick={(e: any) => {
            if (e && e.activePayload) {
              const d = e.activePayload[0]?.payload?.day;
              if (d) setFilterDay(filterDay === d ? null : d);
            }
          }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
            <XAxis dataKey="day" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip
              formatter={(v: number, n: string) => [formatCurrency(v), n === 'cumulative' ? 'Acumulado' : 'Dia']}
              contentStyle={{ fontSize: 10, borderRadius: 8 }}
            />
            <Area type="monotone" dataKey="cumulative" stroke="#22c55e" fill="#dcfce7" strokeWidth={2} cursor="pointer" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>

    {/* Day detail panel */}
    {filterDay && (
      <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden mb-4 fade-in">
        <div className="px-4 py-2.5 border-b border-zinc-50 flex items-center justify-between">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
            Pagamentos do dia {filterDay} ({dayReceipts.length} recebimento{dayReceipts.length !== 1 ? 's' : ''})
          </p>
          <button onClick={() => setFilterDay(null)} className="text-zinc-400 hover:text-zinc-600"><X size={12} /></button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[10px]">
            <thead>
              <tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
                <th className="px-4 py-2">Cliente</th>
                <th className="px-3 py-2">CNPJ/CPF</th>
                <th className="px-3 py-2">Descrição</th>
                <th className="px-3 py-2 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-50">
              {dayReceipts.map(r => (
                <tr key={r.entryId} className="hover:bg-zinc-50/50">
                  <td className="px-4 py-2 font-medium text-zinc-800 truncate max-w-[150px]">{r.clientName}</td>
                  <td className="px-3 py-2 font-mono text-[9px] text-zinc-400">{formatCnpj(r.cnpj)}</td>
                  <td className="px-3 py-2 text-zinc-500 truncate max-w-[160px]">{r.description}</td>
                  <td className="px-3 py-2 text-right font-bold text-emerald-600">{formatCurrency(r.value)}</td>
                </tr>
              ))}
              {!dayReceipts.length && <tr><td colSpan={4} className="px-4 py-4 text-center text-zinc-400">Nenhum pagamento neste dia</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    )}

    {/* Today */}
    <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden mb-4 fade-in">
      <div className="px-4 py-2.5 border-b border-zinc-50">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">Recebidos hoje ({receiptsHoje.length})</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[10px]">
          <thead><tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
            <th className="px-4 py-2">Cliente</th><th className="px-3 py-2">CNPJ/CPF</th><th className="px-3 py-2">Descrição</th><th className="px-3 py-2 text-right">Valor</th>
          </tr></thead>
          <tbody className="divide-y divide-zinc-50">
            {receiptsHoje.map(r => <tr key={r.entryId} className="hover:bg-zinc-50/50">
              <td className="px-4 py-2 font-medium text-zinc-800 truncate max-w-[150px]">{r.clientName}</td>
              <td className="px-3 py-2 font-mono text-[9px] text-zinc-400">{formatCnpj(r.cnpj)}</td>
              <td className="px-3 py-2 text-zinc-500 truncate max-w-[150px]">{r.description}</td>
              <td className="px-3 py-2 text-right font-bold text-emerald-600">{formatCurrency(r.value)}</td>
            </tr>)}
            {!receiptsHoje.length && <tr><td colSpan={4} className="px-4 py-5 text-center text-zinc-400">Nenhum pagamento hoje</td></tr>}
          </tbody>
        </table>
      </div>
    </div>

    {/* Clients */}
    <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden fade-in">
      <div className="px-4 py-2.5 border-b border-zinc-50 flex items-center justify-between gap-3">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">Unidades ({filtered.length})</p>
        <input type="text" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)}
          className="w-48 px-2.5 py-1 text-[10px] bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-200" />
      </div>
      <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
        <table className="w-full text-left text-[10px]">
          <thead className="sticky top-0 bg-white">
            <tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
              <th className="px-4 py-2">Cliente</th>
              <th className="px-3 py-2">CNPJ/CPF</th>
              <th className="px-3 py-2">Etapa</th>
              <th className="px-3 py-2 text-center">Títulos</th>
              <th className="px-3 py-2 text-right">Pago (mês)</th>
              <th className="px-3 py-2 text-right">Total histórico</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50">
            {filtered.map(c => <tr key={c.unitKey} onClick={() => setSel(c)} className="hover:bg-emerald-50/30 cursor-pointer">
              <td className="px-4 py-2 font-medium text-zinc-800 truncate max-w-[150px]">{c.displayName}</td>
              <td className="px-3 py-2 font-mono text-[9px] text-zinc-400">{formatCnpj(c.cnpj)}</td>
              <td className="px-3 py-2 text-[9px] text-zinc-500">{c.hubspot?.etapa || '—'}</td>
              <td className="px-3 py-2 text-center text-zinc-600">{c.titleCount}</td>
              <td className="px-3 py-2 text-right font-bold text-emerald-600">{formatCurrency(c.totalPaidMonth)}</td>
              <td className="px-3 py-2 text-right text-zinc-500">{formatCurrency(c.totalPaidAllTime)}</td>
            </tr>)}
            {!filtered.length && <tr><td colSpan={6} className="px-4 py-8 text-center text-zinc-400">Nenhum cliente</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    <ClientDetail client={sel} onClose={() => setSel(null)} mode="recebidos" />
  </div>);
}

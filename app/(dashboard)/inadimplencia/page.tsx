'use client';
import { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { AlertTriangle, Users, DollarSign, MailWarning, TrendingDown } from 'lucide-react';
import { useDashboard } from '../layout';
import Scorecard from '@/components/Scorecard';
import ChartCard from '@/components/ChartCard';
import ClientDetail from '@/components/ClientDetail';
import { SkeletonScorecard, SkeletonCard, SkeletonTable } from '@/components/Skeleton';
import { formatCurrency, formatPercent, formatCnpj } from '@/lib/utils';
import type { ClientSummary, FilterState, AgingBracket, CollectionStatusLabel } from '@/lib/types';
import { format, parseISO } from 'date-fns';

const BC: Record<string, string> = { '1-30': '#fbbf24', '31-60': '#f97316', '61-90': '#ef4444', '90+': '#991b1b' };

export default function InadimplenciaPage() {
  const { inadimplencia, loading } = useDashboard();
  const [f, setF] = useState<FilterState>({ agingBracket: null, month: null, collectionStatus: null });
  const [sel, setSel] = useState<ClientSummary | null>(null);
  const [search, setSearch] = useState('');

  const fc = useMemo(() => {
    if (!inadimplencia) return [];
    let c = inadimplencia.clients;
    if (f.agingBracket) c = c.filter(x => x.agingBracket === f.agingBracket);
    if (f.month) c = c.filter(x => x.pendingMonths.includes(f.month!));
    if (f.collectionStatus) c = c.filter(x => x.collectionStatusLabel === f.collectionStatus);
    if (search.trim()) { const t = search.toLowerCase(); c = c.filter(x => x.displayName.toLowerCase().includes(t) || x.clientName.toLowerCase().includes(t) || x.cnpj.includes(t) || x.cnpjNormalized.includes(t.replace(/\D/g, ''))); }
    return c;
  }, [inadimplencia, f, search]);

  const sc = useMemo(() => {
    const tot = fc.reduce((s, c) => s + c.totalOpen, 0); const q = fc.length; const sem = fc.filter(c => c.collectionStatusLabel === 'Cobrança Não Enviada').length;
    return { tot, q, ticket: q ? tot / q : 0, sem, pct: q ? (sem / q) * 100 : 0 };
  }, [fc]);

  const tog = (k: keyof FilterState, v: any) => setF(p => ({ ...p, [k]: p[k] === v ? null : v }));
  const hasF = f.agingBracket || f.month || f.collectionStatus;

  if (loading) return <div><h1 className="font-bold text-[16px] text-zinc-900 mb-4">Inadimplência</h1><div className="grid grid-cols-4 gap-3 mb-4 stagger">{[1, 2, 3, 4].map(i => <SkeletonScorecard key={i} />)}</div><SkeletonTable /></div>;
  if (!inadimplencia) return null;
  const { byAgingBracket, byMonth, byCollectionStatus } = inadimplencia;

  return (<div>
    <div className="flex items-center justify-between mb-4">
      <h1 className="font-bold text-[16px] text-zinc-900 flex items-center gap-2"><TrendingDown size={18} className="text-[#E83B3B]" /> Inadimplência</h1>
      {hasF && <button onClick={() => setF({ agingBracket: null, month: null, collectionStatus: null })} className="text-[10px] font-medium text-[#E83B3B] px-2.5 py-1 rounded-lg bg-red-50">Limpar filtros</button>}
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4 stagger">
      <Scorecard title="Total Inadimplente" value={formatCurrency(sc.tot)} icon={AlertTriangle} color="red" />
      <Scorecard title="Clientes" value={String(sc.q)} icon={Users} color="amber" />
      <Scorecard title="Ticket Médio" value={formatCurrency(sc.ticket)} icon={DollarSign} color="slate" />
      <div onClick={() => tog('collectionStatus', 'Cobrança Não Enviada')} className="cursor-pointer">
        <Scorecard title="Sem Cobrança" value={`${sc.sem}`} subtitle={formatPercent(sc.pct)} icon={MailWarning} color={f.collectionStatus === 'Cobrança Não Enviada' ? 'blue' : 'amber'} />
      </div>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mb-4">
      <ChartCard title="Faixa de atraso">
        <ResponsiveContainer width="100%" height={170}><BarChart data={byAgingBracket}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" /><XAxis dataKey="bracket" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 9 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
          <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ fontSize: 10, borderRadius: 8 }} />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} cursor="pointer" onClick={d => tog('agingBracket', d.bracket as AgingBracket)}>
            {byAgingBracket.map(e => <Cell key={e.bracket} fill={BC[e.bracket]} opacity={f.agingBracket && f.agingBracket !== e.bracket ? .2 : 1} />)}
          </Bar>
        </BarChart></ResponsiveContainer>
      </ChartCard>
      <ChartCard title="Mês de vencimento">
        <ResponsiveContainer width="100%" height={170}><BarChart data={byMonth}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" /><XAxis dataKey="month" tick={{ fontSize: 8 }} /><YAxis tick={{ fontSize: 9 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
          <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ fontSize: 10, borderRadius: 8 }} />
          <Bar dataKey="value" fill="#E83B3B" radius={[3, 3, 0, 0]} cursor="pointer" onClick={d => tog('month', d.month)}>
            {byMonth.map(e => <Cell key={e.monthKey} fill="#E83B3B" opacity={f.month && f.month !== e.month ? .2 : 1} />)}
          </Bar>
        </BarChart></ResponsiveContainer>
      </ChartCard>
      <ChartCard title="Status cobrança">
        <div className="space-y-1.5">{byCollectionStatus.map(i => (
          <button key={i.status} onClick={() => tog('collectionStatus', i.status as CollectionStatusLabel)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition ${f.collectionStatus === i.status ? 'border-red-200 bg-red-50' : f.collectionStatus ? 'opacity-25 border-zinc-100' : 'border-zinc-100 hover:bg-zinc-50'}`}>
            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full" style={{ backgroundColor: i.status === 'Cobrança Enviada' ? '#22c55e' : '#E83B3B' }} /><span className="text-[10px] font-medium text-zinc-700">{i.status}</span></div>
            <div className="text-right"><p className="text-[11px] font-bold text-zinc-800">{formatCurrency(i.value)}</p><p className="text-[8px] text-zinc-400">{i.count} clientes</p></div>
          </button>
        ))}</div>
      </ChartCard>
    </div>
    <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden fade-in">
      <div className="px-4 py-2.5 border-b border-zinc-50 flex items-center justify-between gap-3">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">Clientes ({fc.length})</p>
        <input type="text" placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} className="w-48 px-2.5 py-1 text-[10px] bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-200" />
      </div>
      <div className="overflow-x-auto"><table className="w-full text-left text-[10px]">
        <thead><tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
          <th className="px-4 py-2">Cliente</th><th className="px-3 py-2 text-right">Total</th><th className="px-3 py-2 text-center">Atraso</th><th className="px-3 py-2 text-center">Faixa</th><th className="px-3 py-2">Cobrança</th><th className="px-3 py-2">Etapa</th><th className="px-3 py-2">Fechamento</th><th className="px-3 py-2">Último pgto</th>
        </tr></thead>
        <tbody className="divide-y divide-zinc-50">
          {fc.map(c => <tr key={c.cnpjNormalized || c.clientName} onClick={() => setSel(c)} className="hover:bg-red-50/20 cursor-pointer">
            <td className="px-4 py-2 font-medium text-zinc-800 truncate max-w-[160px]">{c.displayName}</td>
            <td className="px-3 py-2 text-right font-bold text-[#E83B3B]">{formatCurrency(c.totalOpen)}</td>
            <td className="px-3 py-2 text-center text-zinc-600">{c.maxDaysOverdue}d</td>
            <td className="px-3 py-2 text-center"><span className="px-1.5 py-0.5 rounded text-[8px] font-bold text-white" style={{ backgroundColor: BC[c.agingBracket] }}>{c.agingBracket}</span></td>
            <td className="px-3 py-2"><span className={`px-1.5 py-0.5 rounded-full text-[8px] font-semibold ${c.collectionStatusLabel === 'Cobrança Enviada' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{c.collectionStatusLabel === 'Cobrança Enviada' ? 'Enviada' : 'Não enviada'}</span></td>
            <td className="px-3 py-2 text-[9px] text-zinc-500">{c.hubspot?.etapa || '—'}</td>
            <td className="px-3 py-2 text-[9px] text-zinc-500">{c.hubspot?.fechamento ? format(parseISO(c.hubspot.fechamento), 'dd/MM/yy') : '—'}</td>
            <td className="px-3 py-2 text-[9px] text-zinc-500">{c.lastPaidDate ? format(parseISO(c.lastPaidDate), 'dd/MM/yy') : '—'}</td>
          </tr>)}
          {!fc.length && <tr><td colSpan={8} className="px-4 py-8 text-center text-zinc-400">Nenhum cliente</td></tr>}
        </tbody>
      </table></div>
    </div>
    <ClientDetail client={sel} onClose={() => setSel(null)} mode="inadimplencia" />
  </div>);
}

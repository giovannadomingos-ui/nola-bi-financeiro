'use client';
import { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { History, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { useDashboard } from '../layout';
import ChartCard from '@/components/ChartCard';
import { SkeletonCard } from '@/components/Skeleton';
import { formatCurrency, formatPercent, formatCnpj } from '@/lib/utils';
import { format, parseISO, startOfMonth, parse } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { HistoricoView, ProcessedReceipt } from '@/lib/types';

// First month of data: March 2026
const START_MONTH = '2026-03';

export default function HistoricoPage() {
  const { inadimplencia, recebidos, loading } = useDashboard();
  const [view, setView] = useState<HistoricoView>('caixa');
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  const history = useMemo(() => {
    if (!inadimplencia || !recebidos) return [];
    const now = new Date();
    const nowKey = format(now, 'yyyy-MM');

    // Build list of months from START_MONTH to current month
    const months: string[] = [];
    let cursor = parse(START_MONTH + '-01', 'yyyy-MM-dd', new Date());
    while (format(cursor, 'yyyy-MM') <= nowKey) {
      months.push(format(cursor, 'yyyy-MM'));
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    }

    const allReceipts = recebidos.allReceipts || [];

    return months.map(m => {
      const label = format(parseISO(m + '-01'), 'MMM/yy', { locale: ptBR });
      const isCurrent = m === nowKey;

      const receiptsInMonth = allReceipts.filter(r => {
        const dateField = view === 'caixa' ? r.date : r.accrualDate;
        try { return format(parseISO(dateField), 'yyyy-MM') === m; } catch { return false; }
      });

      const recTotal = receiptsInMonth.reduce((s, r) => s + r.value, 0);
      // Count distinct units (unitKey) — same logic as Recebidos tab
      const clientesCnpj = new Set(receiptsInMonth.map(r => r.unitKey).filter(Boolean));

      return {
        month: label, monthKey: m,
        inadimplente: isCurrent ? inadimplencia.scorecards.totalInadimplente : 0,
        clientesInad: isCurrent ? inadimplencia.scorecards.qtdClientes : 0,
        ticketInad: isCurrent ? inadimplencia.scorecards.ticketMedio : 0,
        recebido: recTotal,
        clientesRec: clientesCnpj.size,
        ticketRec: receiptsInMonth.length ? recTotal / receiptsInMonth.length : 0,
        pctSemCobranca: isCurrent ? inadimplencia.scorecards.pctCobrancaNaoEnviada : 0,
        isCurrent,
        receipts: receiptsInMonth, // for month drill-down
      };
    });
  }, [inadimplencia, recebidos, view]);

  if (loading) return <div><h1 className="font-bold text-[16px] text-zinc-900 mb-4">Histórico</h1><div className="grid grid-cols-2 gap-3">{[1, 2, 3, 4].map(i => <SkeletonCard key={i} />)}</div></div>;

  return (<div>
    <div className="flex items-center justify-between mb-4">
      <h1 className="font-bold text-[16px] text-zinc-900 flex items-center gap-2"><History size={18} className="text-[#E83B3B]" /> Histórico Financeiro</h1>
      <div className="flex items-center bg-zinc-100 rounded-lg p-0.5">
        <button onClick={() => setView('caixa')}
          className={`px-3 py-1.5 text-[10px] font-semibold rounded-md transition-all ${view === 'caixa' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
          Caixa
        </button>
        <button onClick={() => setView('competencia')}
          className={`px-3 py-1.5 text-[10px] font-semibold rounded-md transition-all ${view === 'competencia' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
          Competência
        </button>
      </div>
    </div>

    <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3 mb-4 flex items-start gap-2">
      <Info size={14} className="text-blue-500 mt-0.5 flex-shrink-0" />
      <p className="text-[9px] text-blue-600">
        <span className="font-semibold">{view === 'caixa' ? 'Caixa' : 'Competência'}: </span>
        {view === 'caixa'
          ? 'Recebimentos agrupados pela data de crédito efetivo. Histórico a partir de março/2026.'
          : 'Recebimentos agrupados pelo mês de competência do serviço. Histórico a partir de março/2026.'
        }
      </p>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
      <ChartCard title={`Evolução de recebimentos — ${view === 'caixa' ? 'Caixa' : 'Competência'}`}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
            <XAxis dataKey="month" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ fontSize: 10, borderRadius: 8 }} />
            <Bar dataKey="recebido" name="Recebido" fill="#22c55e" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Unidades que pagaram por mês">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
            <XAxis dataKey="month" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} />
            <Tooltip contentStyle={{ fontSize: 10, borderRadius: 8 }} />
            <Bar dataKey="clientesRec" name="Unidades" fill="#3b82f6" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Ticket médio recebido">
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
            <XAxis dataKey="month" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 9 }} tickFormatter={v => `R$${v.toFixed(0)}`} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ fontSize: 10, borderRadius: 8 }} />
            <Line type="monotone" dataKey="ticketRec" name="Ticket Médio" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Retrato atual — inadimplência">
        <div className="space-y-3">
          {history.filter(h => h.isCurrent).map(h => (
            <div key={h.monthKey} className="bg-red-50/50 border border-red-100 rounded-lg p-3">
              <p className="text-[10px] font-bold text-zinc-800 mb-2">{h.month} (atual)</p>
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div><p className="text-zinc-400 text-[8px] uppercase">Total inadimplente</p><p className="font-bold text-[#E83B3B]">{formatCurrency(h.inadimplente)}</p></div>
                <div><p className="text-zinc-400 text-[8px] uppercase">Clientes</p><p className="font-bold text-zinc-800">{h.clientesInad}</p></div>
                <div><p className="text-zinc-400 text-[8px] uppercase">Ticket médio</p><p className="font-bold text-zinc-800">{formatCurrency(h.ticketInad)}</p></div>
                <div><p className="text-zinc-400 text-[8px] uppercase">Sem cobrança</p><p className="font-bold text-amber-600">{formatPercent(h.pctSemCobranca)}</p></div>
              </div>
            </div>
          ))}
        </div>
      </ChartCard>
    </div>

    {/* Summary table with expandable month rows */}
    <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden fade-in">
      <div className="px-4 py-2.5 border-b border-zinc-50 flex items-center justify-between">
        <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">Resumo mensal — clique para ver clientes</p>
        <p className="text-[9px] text-zinc-400">Visão: {view === 'caixa' ? 'Caixa' : 'Competência'}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[10px]">
          <thead>
            <tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
              <th className="px-4 py-2">Mês</th>
              <th className="px-3 py-2 text-right">Recebido</th>
              <th className="px-3 py-2 text-center">Unidades pgto</th>
              <th className="px-3 py-2 text-right">Ticket médio</th>
              <th className="px-3 py-2 text-right">Inadimplente</th>
              <th className="px-3 py-2 text-center">Clientes inad</th>
              <th className="px-3 py-2 w-6"></th>
            </tr>
          </thead>
          <tbody>
            {history.map(h => (<>
              <tr key={h.monthKey}
                className={`cursor-pointer hover:bg-zinc-50/80 ${h.isCurrent ? 'bg-blue-50/30' : ''} ${expandedMonth === h.monthKey ? 'bg-zinc-50' : ''}`}
                onClick={() => setExpandedMonth(expandedMonth === h.monthKey ? null : h.monthKey)}>
                <td className="px-4 py-2 font-medium text-zinc-800">
                  {h.month} {h.isCurrent && <span className="text-[8px] text-blue-500 ml-1">atual</span>}
                </td>
                <td className="px-3 py-2 text-right font-bold text-emerald-600">{h.recebido > 0 ? formatCurrency(h.recebido) : '—'}</td>
                <td className="px-3 py-2 text-center text-zinc-600">{h.clientesRec || '—'}</td>
                <td className="px-3 py-2 text-right text-zinc-600">{h.ticketRec > 0 ? formatCurrency(h.ticketRec) : '—'}</td>
                <td className="px-3 py-2 text-right font-bold text-[#E83B3B]">{h.inadimplente > 0 ? formatCurrency(h.inadimplente) : '—'}</td>
                <td className="px-3 py-2 text-center text-zinc-600">{h.clientesInad || '—'}</td>
                <td className="px-3 py-2 text-zinc-400">
                  {h.receipts.length > 0
                    ? expandedMonth === h.monthKey ? <ChevronUp size={11} /> : <ChevronDown size={11} />
                    : null
                  }
                </td>
              </tr>
              {/* Expandable: clients who paid this month */}
              {expandedMonth === h.monthKey && h.receipts.length > 0 && (
                <tr key={h.monthKey + '-detail'}>
                  <td colSpan={7} className="px-0 py-0">
                    <div className="bg-zinc-50/80 border-t border-zinc-100 px-6 py-3">
                      <p className="text-[8px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                        Clientes que pagaram em {h.month} ({h.receipts.length} recebimento{h.receipts.length !== 1 ? 's' : ''})
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[10px]">
                          <thead>
                            <tr className="text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
                              <th className="pb-1 text-left">Cliente</th>
                              <th className="pb-1 text-left">CNPJ/CPF</th>
                              <th className="pb-1 text-left">Descrição</th>
                              <th className="pb-1 text-right">Valor</th>
                              <th className="pb-1 text-left">Data pgto</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {h.receipts.map((r: ProcessedReceipt) => (
                              <tr key={r.entryId} className="hover:bg-white">
                                <td className="py-1 pr-3 font-medium text-zinc-800 truncate max-w-[130px]">{r.clientName}</td>
                                <td className="py-1 pr-3 font-mono text-[9px] text-zinc-400">{formatCnpj(r.cnpj)}</td>
                                <td className="py-1 pr-3 text-zinc-500 truncate max-w-[150px]">{r.description}</td>
                                <td className="py-1 text-right font-bold text-emerald-600">{formatCurrency(r.value)}</td>
                                <td className="py-1 pl-3 text-zinc-400">
                                  {(() => { try { return format(parseISO(view === 'caixa' ? r.date : r.accrualDate), 'dd/MM/yy'); } catch { return '—'; } })()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </>))}
          </tbody>
        </table>
      </div>
    </div>
  </div>);
}

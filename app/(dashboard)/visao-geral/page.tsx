'use client';
import { useState, useMemo } from 'react';
import {
  LayoutDashboard, AlertTriangle, Users, DollarSign, TrendingUp, MailWarning,
  Calendar, Handshake, PauseCircle, ExternalLink, ChevronDown, ChevronUp,
  Sparkles, CreditCard, CalendarPlus, ShieldCheck, X, CheckCircle2, XCircle,
} from 'lucide-react';
import { useDashboard } from '../layout';
import Scorecard from '@/components/Scorecard';
import { SkeletonScorecard } from '@/components/Skeleton';
import { formatCurrency, formatPercent, formatCnpj } from '@/lib/utils';
import { format, parseISO, addMonths, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { JotaJaClient, ControleClient } from '@/lib/types';

export default function VisaoGeralPage() {
  const { visaoGeral, inadimplencia, recebidos, loading } = useDashboard();
  const [showJ, setShowJ] = useState(false);
  const [showP, setShowP] = useState(false);
  const [showA, setShowA] = useState(false);
  const [showU, setShowU] = useState(false);
  const [showControle, setShowControle] = useState(false);
  const [controleTab, setControleTab] = useState<'operacao' | 'pausados' | 'descontinuados' | 'churns'>('operacao');

  // Jota Já modal
  const [selJota, setSelJota] = useState<JotaJaClient | null>(null);

  const nextMonthLabel = format(addMonths(startOfMonth(new Date()), 1), 'MMMM/yy', { locale: ptBR });

  const insights = useMemo(() => {
    if (!visaoGeral || !inadimplencia || !recebidos) return [];
    const i: string[] = [];
    const top3 = inadimplencia.clients.slice(0, 3);
    if (top3.length > 0) { const t3 = top3.reduce((s, c) => s + c.totalOpen, 0); const p = visaoGeral.totalInadimplente > 0 ? (t3 / visaoGeral.totalInadimplente) * 100 : 0; i.push(`Os 3 maiores devedores (${top3.map(c => c.displayName).join(', ')}) representam ${formatPercent(p)} do total.`); }
    if (visaoGeral.pctCobrancaNaoEnviada > 30) i.push(`${formatPercent(visaoGeral.pctCobrancaNaoEnviada)} sem cobrança enviada — priorize o envio.`);
    const b90 = inadimplencia.byAgingBracket.find(b => b.bracket === '90+');
    if (b90 && b90.count > 0) i.push(`${b90.count} clientes na faixa 90+ dias (${formatCurrency(b90.value)}).`);
    if (recebidos.scorecards.totalRecebidoMes > 0 && visaoGeral.totalInadimplente > 0) {
      const r = recebidos.scorecards.totalRecebidoMes / visaoGeral.totalInadimplente * 100;
      i.push(`Recebimento do mês = ${formatPercent(r)} do inadimplente — ${r > 20 ? 'boa recuperação!' : 'há espaço para melhorar.'}`);
    }
    if (visaoGeral.upcomingBilling.length > 0) i.push(`${visaoGeral.upcomingBilling.length} cliente(s) iniciam cobrança em ${nextMonthLabel}.`);
    if (visaoGeral.clientesPausados.length > 0) i.push(`${visaoGeral.clientesPausados.length} clientes com cobrança pausada.`);
    return i;
  }, [visaoGeral, inadimplencia, recebidos, nextMonthLabel]);

  if (loading) return <div><h1 className="font-bold text-[16px] text-zinc-900 mb-4">Visão Geral</h1><div className="grid grid-cols-4 gap-3 stagger">{[1, 2, 3, 4, 5, 6, 7, 8].map(i => <SkeletonScorecard key={i} />)}</div></div>;
  if (!visaoGeral) return null;

  return (<div>
    <h1 className="font-bold text-[16px] text-zinc-900 mb-4 flex items-center gap-2"><LayoutDashboard size={18} className="text-[#E83B3B]" /> Visão Geral</h1>

    {insights.length > 0 && <div className="mb-4 bg-zinc-900 rounded-xl px-4 py-3 fade-in">
      <div className="flex items-center gap-1.5 mb-2"><Sparkles size={13} className="text-amber-400" /><p className="text-[9px] font-semibold uppercase tracking-wider text-white/50">Insights</p></div>
      {insights.map((t, i) => <p key={i} className="text-[10px] text-white/75 leading-relaxed mb-1">• {t}</p>)}
    </div>}

    <div className="mb-5">
      <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">Inadimplência</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger">
        <Scorecard title="Total" value={formatCurrency(visaoGeral.totalInadimplente)} icon={AlertTriangle} color="red" />
        <Scorecard title="Clientes" value={String(visaoGeral.qtdClientesInadimplentes)} icon={Users} color="amber" />
        <Scorecard title="Ticket Médio" value={formatCurrency(visaoGeral.ticketMedioInadimplencia)} icon={DollarSign} color="slate" />
        <Scorecard title="Sem Cobrança" value={formatPercent(visaoGeral.pctCobrancaNaoEnviada)} icon={MailWarning} color="amber" />
      </div>
    </div>

    <div className="mb-5">
      <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">Recebidos (mês)</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger">
        <Scorecard title="Total Recebido" value={formatCurrency(visaoGeral.totalRecebidoMes)} icon={TrendingUp} color="green" />
        <Scorecard title="Ticket Médio" value={formatCurrency(visaoGeral.ticketMedioRecebidos)} icon={DollarSign} color="blue" />
        <Scorecard title="Hoje" value={formatCurrency(visaoGeral.recebidosHoje)} icon={Calendar} color="amber" />
        <div onClick={() => setShowA(!showA)} className="cursor-pointer">
          <Scorecard title="Clientes Pagantes" value={String(visaoGeral.totalClientesPagantes)} subtitle="Clique para ver" icon={CreditCard} color="blue" />
        </div>
      </div>
    </div>

    {showA && <Exp title={`${visaoGeral.activeClients.length} clientes ativos`} onClose={() => setShowA(false)}
      headers={['Cliente', 'CNPJ', 'Etapa']}
      rows={visaoGeral.activeClients.map(c => [c.displayName, c.cnpj ? formatCnpj(c.cnpj) : '—', c.hubspot?.etapa || '—'])} />}

    {/* Upcoming Billing */}
    <Toggle icon={CalendarPlus} color="blue"
      title={`${visaoGeral.upcomingBilling.length} clientes iniciam cobrança em ${nextMonthLabel}`}
      sub="Dados do HubSpot (campo início da cobrança)" open={showU} toggle={() => setShowU(!showU)}>
      {visaoGeral.upcomingBilling.length > 0
        ? <Tbl headers={['Cliente', 'CNPJ', 'Início Cobrança', 'Mensalidade', '']}
          rows={visaoGeral.upcomingBilling.map(c => [
            c.name,
            c.cnpj ? formatCnpj(c.cnpj) : '—',
            format(parseISO(c.inicioCobranca), 'dd/MM/yyyy'),
            c.mensalidade != null ? formatCurrency(c.mensalidade) : '—',
            <a key="l" href={c.dealLink} target="_blank" rel="noopener noreferrer" className="text-[9px] text-[#E83B3B] font-medium flex items-center gap-0.5">Abrir<ExternalLink size={8} /></a>,
          ])} />
        : <div className="bg-zinc-50 border border-zinc-100 rounded-xl px-4 py-3"><p className="text-[10px] text-zinc-500">Nenhum cliente com início de cobrança previsto para {nextMonthLabel}.</p></div>
      }
    </Toggle>

    {/* Pausados */}
    <Toggle icon={PauseCircle} color="amber"
      title={`${visaoGeral.clientesPausados.length} clientes com cobrança pausada`}
      sub="HubSpot (etapa pausada e/ou financeiro pagante = Pausado)"
      open={showP} toggle={() => setShowP(!showP)}>
      {visaoGeral.clientesPausados.length > 0
        ? <Tbl headers={['Cliente', 'CNPJ', 'Etapa', 'Status', 'Data pausa', '']}
          rows={visaoGeral.clientesPausados.map(c => [
            c.name,
            c.cnpj ? formatCnpj(c.cnpj) : '—',
            <span key="e" className={`px-1.5 py-0.5 rounded-full text-[8px] font-semibold ${c.dealStage.includes('Pausado') ? 'bg-amber-100 text-amber-700' : 'bg-zinc-100 text-zinc-500'}`}>{c.dealStage || '—'}</span>,
            <span key="s" className={`px-1.5 py-0.5 rounded-full text-[8px] font-semibold ${(c.statusPagamento || '').toLowerCase().includes('pausado') ? 'bg-orange-100 text-orange-700' : 'bg-zinc-100 text-zinc-500'}`}>{c.statusPagamento || '—'}</span>,
            c.pauseDate ? format(parseISO(c.pauseDate), 'dd/MM/yy') : '—',
            <LinkGroup key="l" dealLink={c.dealLink} niboLink={c.niboLink} />,
          ])} />
        : <div className="bg-zinc-50 border border-zinc-100 rounded-xl px-4 py-3"><p className="text-[10px] text-zinc-500">Nenhum cliente pausado no momento.</p></div>
      }
    </Toggle>

    {/* Jota Já — card clicável, abre modal com links */}
    <Toggle icon={Handshake} color="purple"
      title={`${visaoGeral.qtdJotaJa} Jota Já — ${formatCurrency(visaoGeral.totalJotaJa)}`}
      sub="Parceria" open={showJ} toggle={() => setShowJ(!showJ)}>
      <div className="grid grid-cols-1 gap-1.5">
        {visaoGeral.jotaJaClients.map(c => (
          <button key={c.cnpj || c.clientName} onClick={() => setSelJota(c)}
            className="w-full bg-white border border-zinc-100 rounded-xl px-3 py-2.5 flex items-center justify-between text-left hover:bg-purple-50/40 transition cursor-pointer">
            <div>
              <p className="text-[10px] font-semibold text-zinc-800">{c.clientName}</p>
              <p className="text-[9px] text-zinc-400 font-mono">{formatCnpj(c.cnpj)}</p>
              {c.etapa && <p className="text-[8px] text-zinc-400 mt-0.5">{c.etapa}</p>}
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold text-purple-600">{formatCurrency(c.totalOpen)}</p>
              <p className="text-[8px] text-zinc-400">{c.titleCount} título{c.titleCount !== 1 ? 's' : ''}</p>
            </div>
          </button>
        ))}
      </div>
    </Toggle>

    {/* Jota Já modal */}
    {selJota && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={() => setSelJota(null)}>
        <div className="bg-white rounded-2xl shadow-xl w-[340px] p-5" onClick={e => e.stopPropagation()}>
          <div className="flex items-start justify-between mb-3">
            <div>
              <h3 className="font-bold text-[13px] text-zinc-900">{selJota.clientName}</h3>
              <p className="text-[10px] text-zinc-400 font-mono">{formatCnpj(selJota.cnpj)}</p>
            </div>
            <button onClick={() => setSelJota(null)} className="p-1 rounded hover:bg-zinc-100 text-zinc-400"><X size={14} /></button>
          </div>
          <div className="bg-zinc-50 rounded-lg divide-y divide-zinc-100 text-[10px] mb-3">
            <div className="flex justify-between px-3 py-2"><span className="text-zinc-500">Etapa</span><span className="font-medium text-zinc-800">{selJota.etapa || '—'}</span></div>
            <div className="flex justify-between px-3 py-2"><span className="text-zinc-500">CNPJ</span><span className="font-medium text-zinc-800 font-mono">{formatCnpj(selJota.cnpj)}</span></div>
            <div className="flex justify-between px-3 py-2"><span className="text-zinc-500">Em aberto</span><span className="font-bold text-purple-600">{formatCurrency(selJota.totalOpen)}</span></div>
          </div>
          <div className="flex gap-2">
            {selJota.dealLink && (
              <a href={selJota.dealLink} target="_blank" rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-[#E83B3B] text-white text-[10px] font-semibold">
                HubSpot <ExternalLink size={9} />
              </a>
            )}
            {selJota.niboLink && (
              <a href={selJota.niboLink} target="_blank" rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-semibold">
                Nibo <ExternalLink size={9} />
              </a>
            )}
          </div>
        </div>
      </div>
    )}

    {/* ═══════ CONTROLE ═══════ */}
    <Toggle icon={ShieldCheck} color="green"
      title="Controle de clientes"
      sub="Visão por etapa com verificação de cobrança no Nibo"
      open={showControle} toggle={() => setShowControle(!showControle)}>
      {/* Tabs */}
      <div className="flex gap-1 mb-2">
        {(
          [
            { key: 'operacao', label: `Em operação (${visaoGeral.controleEmOperacao.length})` },
            { key: 'pausados', label: `Pausados (${visaoGeral.clientesPausados.length})` },
            { key: 'descontinuados', label: `Descontin. (${visaoGeral.controleDescontinuados.length})` },
            { key: 'churns', label: `Churns (${visaoGeral.controleChurns.length})` },
          ] as const
        ).map(t => (
          <button key={t.key} onClick={() => setControleTab(t.key)}
            className={`px-2.5 py-1 rounded-lg text-[9px] font-semibold transition ${controleTab === t.key ? 'bg-zinc-800 text-white' : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Em Operação */}
      {controleTab === 'operacao' && <ControleTable clients={visaoGeral.controleEmOperacao} />}

      {/* Pausados */}
      {controleTab === 'pausados' && (
        <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
            <table className="w-full text-left text-[10px]">
              <thead className="sticky top-0 bg-white">
                <tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="px-3 py-1.5">Cliente</th>
                  <th className="px-3 py-1.5">CNPJ</th>
                  <th className="px-3 py-1.5">Data pausa</th>
                  <th className="px-3 py-1.5 text-center">Cobrado Nibo</th>
                  <th className="px-3 py-1.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-50">
                {visaoGeral.clientesPausados.map((c, i) => (
                  <tr key={i} className="hover:bg-zinc-50/50">
                    <td className="px-3 py-1.5 font-medium text-zinc-800 truncate max-w-[140px]">{c.name}</td>
                    <td className="px-3 py-1.5 font-mono text-[9px] text-zinc-400">{c.cnpj ? formatCnpj(c.cnpj) : '—'}</td>
                    <td className="px-3 py-1.5 text-zinc-500">{c.pauseDate ? format(parseISO(c.pauseDate), 'dd/MM/yy') : '—'}</td>
                    <td className="px-3 py-1.5 text-center">—</td>
                    <td className="px-3 py-1.5"><LinkGroup dealLink={c.dealLink} niboLink={c.niboLink} /></td>
                  </tr>
                ))}
                {!visaoGeral.clientesPausados.length && <tr><td colSpan={5} className="px-4 py-4 text-center text-zinc-400">Nenhum pausado</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Descontinuados */}
      {controleTab === 'descontinuados' && <ControleTable clients={visaoGeral.controleDescontinuados} showChange />}

      {/* Churns */}
      {controleTab === 'churns' && <ControleTable clients={visaoGeral.controleChurns} showChange />}
    </Toggle>
  </div>);
}

// ─── Sub-components ───────────────────────────────────

function ControleTable({ clients, showChange }: { clients: ControleClient[]; showChange?: boolean }) {
  return (
    <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden">
      <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
        <table className="w-full text-left text-[10px]">
          <thead className="sticky top-0 bg-white">
            <tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">
              <th className="px-3 py-1.5">Cliente</th>
              <th className="px-3 py-1.5">CNPJ</th>
              {showChange && <th className="px-3 py-1.5">Desde</th>}
              <th className="px-3 py-1.5 text-center">Cobrado Nibo</th>
              <th className="px-3 py-1.5"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-50">
            {clients.map((c, i) => (
              <tr key={i} className="hover:bg-zinc-50/50">
                <td className="px-3 py-1.5 font-medium text-zinc-800 truncate max-w-[140px]">{c.name}</td>
                <td className="px-3 py-1.5 font-mono text-[9px] text-zinc-400">{c.cnpj ? formatCnpj(c.cnpj) : '—'}</td>
                {showChange && <td className="px-3 py-1.5 text-zinc-500">{c.changeDate ? format(parseISO(c.changeDate), 'dd/MM/yy') : '—'}</td>}
                <td className="px-3 py-1.5 text-center">
                  {c.cobradoNibo
                    ? <span className="inline-flex items-center gap-0.5 text-emerald-600"><CheckCircle2 size={11} /></span>
                    : <span className="inline-flex items-center gap-0.5 text-zinc-300"><XCircle size={11} /></span>
                  }
                </td>
                <td className="px-3 py-1.5"><LinkGroup dealLink={c.dealLink} niboLink={c.niboLink} /></td>
              </tr>
            ))}
            {!clients.length && <tr><td colSpan={showChange ? 5 : 4} className="px-4 py-4 text-center text-zinc-400">Nenhum cliente</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LinkGroup({ dealLink, niboLink }: { dealLink?: string; niboLink?: string | null }) {
  return (
    <div className="flex items-center gap-2">
      {dealLink && <a href={dealLink} target="_blank" rel="noopener noreferrer" className="text-[9px] text-[#E83B3B] font-medium flex items-center gap-0.5 whitespace-nowrap">Hub<ExternalLink size={8} /></a>}
      {niboLink && <a href={niboLink} target="_blank" rel="noopener noreferrer" className="text-[9px] text-blue-600 font-medium flex items-center gap-0.5 whitespace-nowrap">Nibo<ExternalLink size={8} /></a>}
    </div>
  );
}

function Toggle({ icon: I, color, title, sub, open, toggle, children }: any) {
  const styles: Record<string, string> = { amber: 'bg-amber-50 border-amber-100', purple: 'bg-purple-50 border-purple-100', blue: 'bg-blue-50 border-blue-100', green: 'bg-emerald-50 border-emerald-100' };
  const ics: Record<string, string> = { amber: 'text-amber-600', purple: 'text-purple-600', blue: 'text-blue-600', green: 'text-emerald-600' };
  return <div className="mb-3">
    <button onClick={toggle} className={`w-full ${styles[color] || styles.blue} border rounded-xl px-3.5 py-2.5 flex items-center justify-between hover:opacity-80`}>
      <div className="flex items-center gap-2"><I size={16} className={ics[color] || ics.blue} /><div className="text-left"><p className="text-[11px] font-bold text-zinc-800">{title}</p><p className="text-[9px] text-zinc-500">{sub}</p></div></div>
      {open ? <ChevronUp size={14} className="text-zinc-400" /> : <ChevronDown size={14} className="text-zinc-400" />}
    </button>
    {open && <div className="mt-1.5 fade-in">{children}</div>}
  </div>;
}

function Tbl({ headers, rows }: { headers: string[]; rows: any[][] }) {
  return <div className="bg-white border border-zinc-100 rounded-xl overflow-hidden"><div className="overflow-x-auto max-h-[240px] overflow-y-auto"><table className="w-full text-left text-[10px]">
    <thead className="sticky top-0 bg-white"><tr className="bg-zinc-50/80 text-[8px] font-semibold uppercase tracking-wider text-zinc-400">{headers.map(h => <th key={h} className="px-3 py-1.5">{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-zinc-50">{rows.map((r, i) => <tr key={i} className="hover:bg-zinc-50/50">{r.map((c, j) => <td key={j} className="px-3 py-1.5 text-zinc-700">{c}</td>)}</tr>)}</tbody>
  </table></div></div>;
}

function Exp({ title, onClose, headers, rows }: { title: string; onClose: () => void; headers: string[]; rows: any[][] }) {
  return <div className="mb-4 fade-in"><div className="flex items-center justify-between mb-1.5"><p className="text-[10px] font-semibold text-zinc-600">{title}</p><button onClick={onClose} className="text-[9px] text-zinc-400">Fechar</button></div><Tbl headers={headers} rows={rows} /></div>;
}

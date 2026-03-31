'use client';
import { X, ExternalLink, Building2 } from 'lucide-react';
import type { ClientSummary, ReceivedClientSummary, HubSpotEnrichment } from '@/lib/types';
import { formatCurrency, formatCnpj } from '@/lib/utils';
import { format, parseISO } from 'date-fns';

type Client = ClientSummary | ReceivedClientSummary | null;

export default function ClientDetail({ client, onClose, mode = 'inadimplencia' }: { client: Client; onClose: () => void; mode?: string }) {
  if (!client) return null;
  const hs = client.hubspot;
  const isRec = mode === 'recebidos' && 'receipts' in client;
  const isInad = mode === 'inadimplencia' && 'titles' in client;

  return (<>
    <div className="fixed inset-0 bg-black/15 z-40" onClick={onClose} />
    <div className="fixed right-0 top-0 h-full w-[420px] max-w-[90vw] bg-white shadow-xl z-50 overflow-y-auto slide-in">
      <div className="sticky top-0 bg-white border-b border-zinc-100 px-5 py-3.5 flex items-start justify-between z-10">
        <div className="flex-1 min-w-0 pr-3">
          <h2 className="font-bold text-[14px] text-zinc-900 truncate">{client.displayName}</h2>
          {client.displayName !== client.clientName && <p className="text-[10px] text-zinc-400">{client.clientName}</p>}
          <p className="text-[10px] text-zinc-400 font-mono mt-0.5">{formatCnpj(client.cnpj)}</p>
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-zinc-100 text-zinc-400"><X size={16} /></button>
      </div>
      <div className="px-5 py-4 space-y-4">
        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-2">
          {isInad && <>
            <MC l="Em aberto" v={formatCurrency((client as ClientSummary).totalOpen)} c="red" />
            <MC l="Títulos" v={String((client as ClientSummary).titleCount)} c="zinc" />
            <MC l="Maior atraso" v={`${(client as ClientSummary).maxDaysOverdue}d`} c="amber" />
            <MC l="Último pgto" v={(client as ClientSummary).lastPaidDate ? format(parseISO((client as ClientSummary).lastPaidDate!), 'dd/MM/yy') : 'Nunca'} c="zinc" />
          </>}
          {isRec && <>
            <MC l="Pago este mês" v={formatCurrency((client as ReceivedClientSummary).totalPaidMonth)} c="green" />
            <MC l="Títulos (mês)" v={String((client as ReceivedClientSummary).titleCount)} c="zinc" />
            <MC l="Total já pago" v={formatCurrency((client as ReceivedClientSummary).totalPaidAllTime)} c="blue" />
            <MC l="Mensalidades pagas" v={String((client as ReceivedClientSummary).paidReceiptCountAllTime)} c="zinc" />
          </>}
        </div>

        {/* HubSpot block */}
        {hs ? <HSBlock hs={hs} /> : <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2.5"><p className="text-[10px] text-amber-700">Não encontrado no HubSpot</p></div>}

        {/* Titles (inadimplência) */}
        {isInad && <div>
          <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">Títulos ({(client as ClientSummary).titles.length})</p>
          <div className="space-y-1 max-h-[260px] overflow-y-auto">
            {(client as ClientSummary).titles.map(t => (
              <div key={t.scheduleId} className="bg-zinc-50 border border-zinc-100 rounded-lg px-3 py-2">
                <div className="flex justify-between items-start mb-0.5">
                  <p className="text-[10px] font-medium text-zinc-700 flex-1 truncate pr-2">{t.description || '—'}</p>
                  <p className={`text-[11px] font-bold ${t.isPaid ? 'text-emerald-600' : 'text-[#E83B3B]'}`}>{formatCurrency(t.isPaid ? t.paidValue : t.openValue)}</p>
                </div>
                <div className="flex gap-2 text-[9px] text-zinc-400">
                  <span>Venc: {format(parseISO(t.dueDate), 'dd/MM/yy')}</span>
                  {!t.isPaid && <span className="text-[#E83B3B]">{t.daysOverdue}d</span>}
                </div>
              </div>
            ))}
          </div>
        </div>}

        {/* Receipts (recebidos) */}
        {isRec && <div>
          <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">Recebimentos ({(client as ReceivedClientSummary).receipts.length})</p>
          <div className="space-y-1 max-h-[260px] overflow-y-auto">
            {(client as ReceivedClientSummary).receipts.map(r => (
              <div key={r.entryId} className="bg-zinc-50 border border-zinc-100 rounded-lg px-3 py-2">
                <div className="flex justify-between items-start mb-0.5">
                  <p className="text-[10px] font-medium text-zinc-700 flex-1 truncate pr-2">{r.description || '—'}</p>
                  <p className="text-[11px] font-bold text-emerald-600">{formatCurrency(r.value)}</p>
                </div>
                <div className="flex gap-2 text-[9px] text-zinc-400">
                  <span>Pago: {format(parseISO(r.date), 'dd/MM/yy')}</span>
                  <span>Comp: {format(parseISO(r.accrualDate), 'MMM/yy')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>}
      </div>
    </div>
  </>);
}

function MC({ l, v, c }: { l: string; v: string; c: string }) {
  const bg = c === 'red' ? 'bg-red-50 border-red-100' : c === 'green' ? 'bg-emerald-50 border-emerald-100' : c === 'amber' ? 'bg-amber-50 border-amber-100' : c === 'blue' ? 'bg-blue-50 border-blue-100' : 'bg-zinc-50 border-zinc-100';
  return <div className={`${bg} border rounded-lg px-3 py-2`}><p className="text-[8px] font-semibold uppercase tracking-wider text-zinc-400">{l}</p><p className="text-[14px] font-bold text-zinc-800 mt-0.5">{v}</p></div>;
}

function HSBlock({ hs }: { hs: HubSpotEnrichment }) {
  return (<div>
    <p className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5 flex items-center gap-1"><Building2 size={10} /> HubSpot</p>
    <div className="bg-zinc-50 rounded-lg border border-zinc-100 divide-y divide-zinc-100 text-[10px]">
      <R l="Etapa" v={hs.etapa || '—'} />
      <R l="Fechamento" v={hs.fechamento ? format(parseISO(hs.fechamento), 'dd/MM/yyyy') : '—'} />
      <R l="Status" v={hs.statusPagamento || '—'} />
      <R l="Início cobrança" v={hs.inicioCobranca ? format(parseISO(hs.inicioCobranca), 'dd/MM/yyyy') : '—'} />
      {hs.mensalidade != null && <R l="Mensalidade" v={formatCurrency(hs.mensalidade)} />}
      {hs.parceiro && <R l="Parceiro" v={hs.parceiro} />}
      {/* Links */}
      <div className="px-3 py-2 flex items-center gap-3">
        <a href={hs.dealLink} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#E83B3B]">
          HubSpot <ExternalLink size={9} />
        </a>
        {hs.niboLink && (
          <a href={hs.niboLink} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600">
            Nibo <ExternalLink size={9} />
          </a>
        )}
      </div>
    </div>
  </div>);
}

function R({ l, v }: { l: string; v: string }) {
  return <div className="flex justify-between px-3 py-1.5"><span className="text-zinc-500">{l}</span><span className="font-medium text-zinc-800">{v}</span></div>;
}

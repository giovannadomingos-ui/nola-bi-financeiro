'use client';
import { useState, useEffect, useCallback } from 'react';
import type { NiboSchedule, NiboReceipt, HubSpotDeal, InadimplenciaData, RecebidosData, VisaoGeralData } from './types';
import {
  filterNiboSchedules, deduplicateByScheduleId, processTitle,
  filterReceipts, deduplicateReceipts, processReceipt,
  groupByClient, buildDealMap,
  buildInadimplenciaData, buildRecebidosData, buildVisaoGeralData,
} from './utils';

export function useDashboardData() {
  const [inadimplencia, setInadimplencia] = useState<InadimplenciaData | null>(null);
  const [recebidos, setRecebidos] = useState<RecebidosData | null>(null);
  const [visaoGeral, setVisaoGeral] = useState<VisaoGeralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [schedRes, recpRes, hsRes] = await Promise.all([
        fetch('/api/nibo'),
        fetch('/api/nibo-receipts'),
        fetch('/api/hubspot'),
      ]);

      if (!schedRes.ok) throw new Error(`Erro Nibo Schedules: ${(await schedRes.json().catch(() => ({}))).error || schedRes.statusText}`);
      if (!recpRes.ok) throw new Error(`Erro Nibo Receipts: ${(await recpRes.json().catch(() => ({}))).error || recpRes.statusText}`);

      const niboRaw: NiboSchedule[] = (await schedRes.json()).items || [];
      const receiptsRaw: NiboReceipt[] = (await recpRes.json()).items || [];
      let hubspotDeals: HubSpotDeal[] = [];
      if (hsRes.ok) hubspotDeals = (await hsRes.json()).deals || [];

      // Schedules pipeline (inadimplência)
      const filtered = filterNiboSchedules(niboRaw);
      const deduped = deduplicateByScheduleId(filtered);
      const processed = deduped.map(processTitle);

      // Receipts pipeline (recebidos)
      const filteredReceipts = filterReceipts(receiptsRaw);
      const dedupedReceipts = deduplicateReceipts(filteredReceipts);
      const processedReceipts = dedupedReceipts.map(processReceipt);

      const dealMap = buildDealMap(hubspotDeals);
      const today = new Date().toISOString().split('T')[0];
      const overdue = processed.filter(t => !t.isPaid && t.dueDate < today);
      const jota = overdue.filter(t => t.isJotaJa);
      const clients = groupByClient(overdue, processed, dealMap);
      const inadData = buildInadimplenciaData(clients);
      const recData = buildRecebidosData(processedReceipts, dealMap);
      const visData = buildVisaoGeralData(inadData, recData, jota, processed, dealMap, hubspotDeals, processedReceipts);

      setInadimplencia(inadData);
      setRecebidos(recData);
      setVisaoGeral(visData);

      console.log(`[Nola BI v8] Schedules: ${niboRaw.length} → ${filtered.length} → ${deduped.length}`);
      console.log(`[Nola BI v8] Receipts: ${receiptsRaw.length} → ${filteredReceipts.length} → ${dedupedReceipts.length}`);
      console.log(`[Nola BI v8] Recebidos mês: R$${recData.scorecards.totalRecebidoMes.toFixed(2)} | Unidades: ${recData.scorecards.qtdClientesMes}`);
      console.log(`[Nola BI v8] Controle: ${visData.controleEmOperacao.length} em op. | ${visData.controleDescontinuados.length} descontin. | ${visData.controleChurns.length} churns`);

      setLastUpdate(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    } catch (e: any) { setError(e.message || 'Erro'); } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);
  return { inadimplencia, recebidos, visaoGeral, loading, error, lastUpdate, refresh: fetchData };
}

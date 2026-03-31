// ═══════════════════════════════════════════════
// NIBO SCHEDULES
// ═══════════════════════════════════════════════
export interface NiboSchedule {
  scheduleId: string;
  description: string;
  openValue: number;
  paidValue: number;
  isPaid: boolean;
  dueDate: string;
  accrualDate: string;
  writeOffDate: string | null;
  updateDate: string | null;
  stakeholder: { name: string; cpfCnpj: string };
  collectionStatus: { code: number; description: string };
  category: { name: string };
}

// ═══════════════════════════════════════════════
// NIBO RECEIPTS
// ═══════════════════════════════════════════════
export interface NiboReceipt {
  entryId: string;
  scheduleId: string;
  date: string;
  accrualDate: string;
  value: number;
  description: string;
  identifier: string;
  isReconciliated: boolean;
  isTransfer: boolean;
  stakeholder: { id: string; name: string; isDeleted: boolean; type?: string; cpfCnpj?: string };
  category: { id: string; name: string; isDeleted: boolean; type: string };
  categories: { categoryId: string; categoryName: string; value: number; type: string }[];
  account?: { id: string; name: string };
}

// ═══════════════════════════════════════════════
// PROCESSED RECEIPT
// unitKey = cnpjNormalized + "::" + descriptionBase
// Allows same-CNPJ multi-unit clients to be counted separately
// ═══════════════════════════════════════════════
export interface ProcessedReceipt {
  entryId: string;
  scheduleId: string;
  clientName: string;
  cnpj: string;
  cnpjNormalized: string;
  unitKey: string;
  description: string;
  value: number;
  date: string;
  accrualDate: string;
  isJotaJa: boolean;
  isMensalidadeNola: boolean;
}

// ═══════════════════════════════════════════════
// HUBSPOT
// ═══════════════════════════════════════════════
export interface HubSpotDeal {
  id: string;
  properties: {
    dealname?: string;
    dealstage?: string;
    closedate?: string;
    data_de_inicio_da_cobranca?: string;
    financeiro_mensalidade?: string;
    qual_parceiro?: string;
    financeiro_pagante?: string;
    cnpj?: string;
    cs_link_nibo?: string;
    hs_date_entered_dealstage?: string;
  };
}

export interface HubSpotSearchResponse {
  total: number;
  results: HubSpotDeal[];
  paging?: { next?: { after: string } };
}

export type AgingBracket = '1-30' | '31-60' | '61-90' | '90+';
export type CollectionStatusLabel = 'Cobrança Enviada' | 'Cobrança Não Enviada' | 'Outro';

// ═══════════════════════════════════════════════
// PROCESSED TITLE (inadimplência)
// ═══════════════════════════════════════════════
export interface ProcessedTitle {
  scheduleId: string;
  clientName: string;
  cnpj: string;
  cnpjNormalized: string;
  description: string;
  openValue: number;
  paidValue: number;
  isPaid: boolean;
  dueDate: string;
  accrualDate: string;
  updateDate: string | null;
  daysOverdue: number;
  agingBracket: AgingBracket;
  collectionStatus: string;
  collectionStatusCode: number;
  collectionStatusLabel: CollectionStatusLabel;
  category: string;
  isJotaJa: boolean;
}

export interface HubSpotEnrichment {
  dealId: string;
  dealName: string;
  etapa: string;
  fechamento: string | null;
  inicioCobranca: string | null;
  mensalidade: number | null;
  statusPagamento: string | null;
  parceiro: string | null;
  dealLink: string;
  niboLink: string | null;
}

export interface ClientSummary {
  clientName: string;
  displayName: string;
  cnpj: string;
  cnpjNormalized: string;
  totalOpen: number;
  titleCount: number;
  pendingMonths: string[];
  maxDaysOverdue: number;
  agingBracket: AgingBracket;
  collectionStatusLabel: CollectionStatusLabel;
  isJotaJa: boolean;
  titles: ProcessedTitle[];
  totalPaid: number;
  lastPaidDate: string | null;
  hubspot?: HubSpotEnrichment;
}

export interface ReceivedClientSummary {
  clientName: string;
  displayName: string;
  cnpj: string;
  cnpjNormalized: string;
  unitKey: string;
  totalPaidMonth: number;
  titleCount: number;
  receipts: ProcessedReceipt[];
  totalPaidAllTime: number;
  paidReceiptCountAllTime: number;
  hubspot?: HubSpotEnrichment;
}

export interface InadimplenciaData {
  scorecards: { totalInadimplente: number; qtdClientes: number; ticketMedio: number; pctCobrancaNaoEnviada: number; qtdSemCobranca: number };
  byAgingBracket: { bracket: string; value: number; count: number }[];
  byMonth: { month: string; monthKey: string; value: number; count: number }[];
  byCollectionStatus: { status: string; value: number; count: number }[];
  clients: ClientSummary[];
}

export interface RecebidosData {
  scorecards: { totalRecebidoMes: number; ticketMedio: number; recebidosHoje: number; qtdTitulosHoje: number; qtdClientesMes: number };
  byCompetencia: { month: string; monthKey: string; value: number }[];
  byDayOfMonth: { day: number; value: number; cumulative: number }[];
  receiptsHoje: ProcessedReceipt[];
  receiptsMonth: ProcessedReceipt[];
  clientsMonth: ReceivedClientSummary[];
  receiptsByDay: Record<number, ProcessedReceipt[]>;
  allReceipts: ProcessedReceipt[];
}

export interface JotaJaClient {
  clientName: string;
  cnpj: string;
  totalOpen: number;
  titleCount: number;
  dealLink?: string;
  niboLink?: string | null;
  etapa?: string;
}

export interface ActiveClient {
  clientName: string;
  displayName: string;
  cnpj: string;
  hubspot?: HubSpotEnrichment;
}

export interface PausadoClient {
  name: string;
  cnpj: string;
  dealStage: string;
  statusPagamento: string;
  pauseSource: 'dealstage' | 'financeiro_pagante' | 'both';
  dealLink: string;
  niboLink: string | null;
  pauseDate: string | null;
}

export interface UpcomingBillingClient {
  name: string;
  cnpj: string;
  inicioCobranca: string;
  mensalidade: number | null;
  dealLink: string;
}

export interface ControleClient {
  name: string;
  cnpj: string;
  dealStage: string;
  dealLink: string;
  niboLink: string | null;
  cobradoNibo: boolean;
  changeDate: string | null;
}

export interface VisaoGeralData {
  totalInadimplente: number;
  qtdClientesInadimplentes: number;
  ticketMedioInadimplencia: number;
  pctCobrancaNaoEnviada: number;
  totalRecebidoMes: number;
  ticketMedioRecebidos: number;
  recebidosHoje: number;
  totalClientesPagantes: number;
  activeClients: ActiveClient[];
  clientesPausados: PausadoClient[];
  jotaJaClients: JotaJaClient[];
  qtdJotaJa: number;
  totalJotaJa: number;
  upcomingBilling: UpcomingBillingClient[];
  controleEmOperacao: ControleClient[];
  controleDescontinuados: ControleClient[];
  controleChurns: ControleClient[];
}

export interface FilterState { agingBracket: AgingBracket | null; month: string | null; collectionStatus: CollectionStatusLabel | null }
export type HistoricoView = 'caixa' | 'competencia';

export interface MonthlySnapshot {
  month: string; label: string;
  totalInadimplente: number; qtdClientesInad: number; ticketMedioInad: number;
  totalRecebido: number; qtdClientesRecebidos: number; ticketMedioRecebidos: number;
  pctCobrancaNaoEnviada: number; byBracket: Record<string, number>;
}

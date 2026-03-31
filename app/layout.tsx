import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Nola BI Financeiro',
  description: 'Dashboard financeiro — Inadimplência & Contas Recebidas',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[var(--bg-primary)]">{children}</body>
    </html>
  );
}

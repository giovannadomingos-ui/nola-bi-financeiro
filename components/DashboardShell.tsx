'use client';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { TrendingUp, TrendingDown, LayoutDashboard, History, RefreshCw } from 'lucide-react';

const NAV = [
  { href:'/recebidos', label:'Recebidos', icon:TrendingUp },
  { href:'/inadimplencia', label:'Inadimplência', icon:TrendingDown },
  { href:'/visao-geral', label:'Visão Geral', icon:LayoutDashboard },
  { href:'/historico', label:'Histórico', icon:History },
];

export default function DashboardShell({children,onRefresh,loading,lastUpdate}:{children:React.ReactNode;onRefresh?:()=>void;loading?:boolean;lastUpdate?:string}) {
  const path=usePathname();
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-[200px] flex-shrink-0 bg-white border-r border-zinc-100 flex flex-col">
        <div className="px-5 py-5 border-b border-zinc-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E83B3B] flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="7" cy="7" r="3" fill="white"/><circle cx="17" cy="7" r="3" fill="white"/><circle cx="7" cy="17" r="3" fill="white"/><circle cx="17" cy="17" r="3" fill="white"/></svg>
            </div>
            <div><p className="font-bold text-[15px] text-zinc-900 tracking-tight">nola</p><p className="text-[9px] text-zinc-400 font-medium uppercase tracking-[.2em]">financeiro</p></div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-3 space-y-0.5">
          {NAV.map(i=>{const a=path===i.href;const I=i.icon;return(
            <Link key={i.href} href={i.href} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium transition-all ${a?'bg-red-50 text-[#E83B3B]':'text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50'}`}>
              <I size={15}/>{i.label}
            </Link>
          );})}
        </nav>
        <div className="px-4 py-3 border-t border-zinc-100">
          {lastUpdate&&<p className="text-[9px] text-zinc-300 mb-1.5">{lastUpdate}</p>}
          <button onClick={onRefresh} disabled={loading} className="flex items-center gap-1.5 text-[10px] text-zinc-400 hover:text-zinc-600 disabled:opacity-30">
            <RefreshCw size={11} className={loading?'animate-spin':''}/> Atualizar
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto bg-[#fafafa] p-6">{children}</main>
    </div>
  );
}

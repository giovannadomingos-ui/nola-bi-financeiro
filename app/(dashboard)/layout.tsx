'use client';
import { createContext, useContext } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { useDashboardData } from '@/lib/useDashboardData';
import type { InadimplenciaData, RecebidosData, VisaoGeralData } from '@/lib/types';

const Ctx = createContext<{inadimplencia:InadimplenciaData|null;recebidos:RecebidosData|null;visaoGeral:VisaoGeralData|null;loading:boolean;error:string|null}>({inadimplencia:null,recebidos:null,visaoGeral:null,loading:true,error:null});
export function useDashboard(){return useContext(Ctx);}

export default function Layout({children}:{children:React.ReactNode}){
  const {inadimplencia,recebidos,visaoGeral,loading,error,lastUpdate,refresh}=useDashboardData();
  return(<Ctx.Provider value={{inadimplencia,recebidos,visaoGeral,loading,error}}>
    <DashboardShell onRefresh={refresh} loading={loading} lastUpdate={lastUpdate||undefined}>
      {error&&<div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-[11px]"><strong>Erro:</strong> {error}</div>}
      {children}
    </DashboardShell>
  </Ctx.Provider>);
}

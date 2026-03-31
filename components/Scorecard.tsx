'use client';
import { LucideIcon } from 'lucide-react';
const C:Record<string,{bg:string;ic:string;bd:string}>={
  red:{bg:'bg-red-50/60',ic:'text-[#E83B3B]',bd:'border-red-100'},
  green:{bg:'bg-emerald-50/60',ic:'text-emerald-600',bd:'border-emerald-100'},
  amber:{bg:'bg-amber-50/60',ic:'text-amber-500',bd:'border-amber-100'},
  slate:{bg:'bg-zinc-50',ic:'text-zinc-400',bd:'border-zinc-100'},
  blue:{bg:'bg-blue-50/60',ic:'text-blue-500',bd:'border-blue-100'},
};
export default function Scorecard({title,value,subtitle,icon:Icon,color,loading}:{title:string;value:string;subtitle?:string;icon:LucideIcon;color:string;loading?:boolean}){
  const c=C[color]||C.slate;
  return(<div className={`${c.bg} border ${c.bd} rounded-xl px-4 py-3.5 fade-in`}>
    <div className="flex items-start justify-between">
      <div className="flex-1 min-w-0">
        <p className="text-[9px] font-semibold uppercase tracking-[.12em] text-zinc-400 mb-1">{title}</p>
        {loading?<div className="h-6 w-20 bg-zinc-200 rounded pulse-soft"/>:
          <p className="text-[19px] font-bold text-zinc-900 tracking-tight leading-tight truncate">{value}</p>}
        {subtitle&&!loading&&<p className="text-[9px] text-zinc-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className={`${c.ic} mt-0.5 opacity-60`}><Icon size={18} strokeWidth={2}/></div>
    </div>
  </div>);
}

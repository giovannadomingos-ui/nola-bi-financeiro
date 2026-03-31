'use client';
export default function ChartCard({title,children,className=''}:{title:string;children:React.ReactNode;className?:string}){
  return(<div className={`bg-white border border-zinc-100 rounded-xl p-4 fade-in ${className}`}>
    <h3 className="text-[9px] font-semibold uppercase tracking-[.12em] text-zinc-400 mb-3">{title}</h3>{children}
  </div>);
}

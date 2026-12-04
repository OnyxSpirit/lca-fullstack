import {useEffect,useRef,type ReactNode} from 'react';

export function ExpandableSection({title,children,openWhen}:{title:string;children:ReactNode;openWhen?:boolean}){
  const details=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{if(openWhen&&details.current)details.current.open=true},[openWhen]);
  return <details ref={details} className="rounded-lg border border-slate-200 bg-white"><summary className="cursor-pointer p-3 font-semibold text-slate-800">{title}</summary><div className="border-t p-3">{children}</div></details>;
}

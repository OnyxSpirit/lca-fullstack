import { apiDownload } from "./apiClient";
export async function openBusinessPdf(
  type: "sale" | "delivery" | "repair_order" | "vehicle" | "quotation" | "proforma",
  id: string,
  download = false,
) {
  const endpoint = type === "delivery" ? `/deliveries/${id}/pdf` : type === "repair_order" ? `/repair-orders/${id}/pdf` : type === "quotation" ? `/quotations/${id}/pdf` : type === "proforma" ? `/proformas/${id}/pdf` : `/documents/business/${type}/${id}/pdf`;
  const blob = await apiDownload(`${endpoint}${download ? "?download=true" : ""}`);
  const url = URL.createObjectURL(blob);
  if (download) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}-${id}.pdf`;
    a.click();
  } else window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function openDeliveryPlanningPdf(date: string) {
  const blob = await apiDownload(`/deliveries-planning/pdf?date=${encodeURIComponent(date)}`);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function openOfficialPdf(endpoint:string,_downloadName='document-officiel.pdf'){
  const preview=window.open('','_blank');if(preview)preview.opener=null;
  try{
    const blob=await apiDownload(endpoint),url=URL.createObjectURL(blob);
    if(preview){preview.location.replace(url);preview.addEventListener('pagehide',()=>URL.revokeObjectURL(url),{once:true})}
    else{const anchor=document.createElement('a');anchor.href=url;anchor.download=_downloadName;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  }catch(error){preview?.close();throw error}
}

export async function downloadOfficialPdf(endpoint:string,fileName:string){
  const blob=await apiDownload(endpoint),url=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=url;anchor.download=fileName;anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export async function printOfficialPdf(endpoint:string){
  const preview=window.open('','_blank');if(preview)preview.opener=null;
  try{
    const blob=await apiDownload(endpoint),url=URL.createObjectURL(blob);
    if(!preview){window.open(url,'_blank','noopener,noreferrer');setTimeout(()=>URL.revokeObjectURL(url),60000);return}
    const frame=preview.document.createElement('iframe');frame.style.cssText='width:100vw;height:100vh;border:0';
    frame.onload=()=>{try{frame.contentWindow?.print()}catch{/* Le lecteur PDF du navigateur peut proposer sa propre commande. */}};
    frame.src=url;preview.document.body.style.margin='0';preview.document.body.appendChild(frame);
    preview.addEventListener('pagehide',()=>URL.revokeObjectURL(url),{once:true});
  }catch(error){preview?.close();throw error}
}

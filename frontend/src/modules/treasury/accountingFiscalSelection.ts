export function selectCurrentFiscalYear<T extends {startDate:string;endDate:string}>(years:T[],today:string):T|undefined{
 return years.find(year=>String(year.startDate).slice(0,10)<=today&&String(year.endDate).slice(0,10)>=today);
}

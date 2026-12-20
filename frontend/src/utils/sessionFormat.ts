export function elapsedLabel(start:string,end?:string,now=Date.now()) {
  const seconds=Math.max(0,Math.floor(((end?Date.parse(end):now)-Date.parse(start))/1000));
  if(!Number.isFinite(seconds))return "Unavailable";
  return `${String(Math.floor(seconds/3600)).padStart(2,"0")}:${String(Math.floor(seconds/60)%60).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
}
export function sessionMoney(value:number|null|undefined,currency?:string|null) {
  if(value==null||!currency||!Number.isFinite(value)||!/^[A-Z]{3}$/.test(currency))return "Unavailable";
  return new Intl.NumberFormat("en-NG",{style:"currency",currency}).format(value);
}

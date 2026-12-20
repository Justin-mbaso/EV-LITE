// A boolean only: no VIN, pending vehicle body or idempotency key is stored here.
const prefix="evlite:vehicle-add-pending:";
export function vehicleSavePending(userId:string){try{return sessionStorage.getItem(prefix+userId)==="1"}catch{return false}}
export function markVehicleSavePending(userId:string){try{sessionStorage.setItem(prefix+userId,"1")}catch{/* The in-memory key/body remain available until reload. */}}
export function clearVehicleSavePending(userId:string){try{sessionStorage.removeItem(prefix+userId)}catch{/* Storage is optional. */}}
export function clearVehicleSaveHints(){try{for(const key of Object.keys(sessionStorage))if(key.startsWith(prefix))sessionStorage.removeItem(key)}catch{/* Storage is optional. */}}

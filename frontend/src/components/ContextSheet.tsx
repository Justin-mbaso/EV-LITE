import { useRef, type ReactNode } from "react";
export type SheetPosition = "collapsed" | "partial" | "full";
export function ContextSheet({ children, position, onPosition }: { children: ReactNode; position: SheetPosition; onPosition: (p: SheetPosition) => void }) {
 const start=useRef<number | null>(null),suppress=useRef(false);
 const cycle=()=>onPosition(position==="collapsed"?"partial":position==="partial"?"full":"collapsed");
 return <section className={"context-sheet sheet-"+position} aria-label="Charging stations">
 <button className="context-handle" aria-label={position==="full"?"Collapse station sheet":"Expand station sheet"} aria-expanded={position!=="collapsed"} aria-controls="station-sheet-content"
 onClick={()=>{if(suppress.current){suppress.current=false;return}cycle()}}
 onKeyDown={e=>{if(["ArrowUp","Home","ArrowDown","End"].includes(e.key)){e.preventDefault();onPosition(e.key==="ArrowUp"||e.key==="Home"?"full":"collapsed")}}}
 onPointerDown={e=>{start.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
 onPointerCancel={()=>{start.current=null}}
 onPointerUp={e=>{if(start.current!==null&&Math.abs(e.clientY-start.current)>35){suppress.current=true;onPosition(e.clientY<start.current?"full":"collapsed")}start.current=null}}><span /></button>
 <div className="context-content" id="station-sheet-content">{children}</div></section>;
}

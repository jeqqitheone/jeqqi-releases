import './schedule-controls.css';
import {useEffect,useRef,useState} from 'react';
import {formatScheduleClock,parseScheduleClock} from '../utils/schedule-clock.ts';
export function ScheduleClock({label,value,onChange,disabled=false}:{label:string;value:string;onChange:(time:string)=>void;disabled?:boolean}) {
 const [draft,setDraft]=useState(()=>formatScheduleClock(value)),[error,setError]=useState(''),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(input.current!==document.activeElement){setDraft(formatScheduleClock(value));setError('');input.current?.setCustomValidity('');}},[value]);
 const enter=(text:string)=>{setDraft(text);const time=parseScheduleClock(text),message=time===null?'Use 2pm or 2:30 PM. Include AM or PM.':'';setError(message);input.current?.setCustomValidity(message);time!==null&&onChange(time);};
 return <div className="schedule-clock"><label>{label}<input ref={input} aria-label={label} disabled={disabled} required value={draft} aria-invalid={error!==''} placeholder="2:30 PM" onChange={e=>enter(e.target.value)} onBlur={()=>error===''&&setDraft(formatScheduleClock(value))}/></label>{error&&<small role="alert">{error}</small>}</div>;
}

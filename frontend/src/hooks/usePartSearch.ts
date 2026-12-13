import { useEffect, useState } from 'react';

export function usePartSearch(text:string) {
  const [query,set] = useState(text);
  useEffect(()=>{const timer=setTimeout(()=>set(text),250); return ()=>clearTimeout(timer);},[text]);
  return query;
}

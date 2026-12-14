import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { MixtureDraft } from '@saucelab/shared';
import { PourController, pourDuration, pourFrame, type PourOperation } from './pouring';
import type { LabIngredient } from './ingredients';

export function usePouring() {
  const reduced=useReducedMotion();
  const controller=useRef(new PourController());
  const playback=useRef<number|null>(null);
  const [frame,setFrame]=useState<{operation:PourOperation;progress:number}|null>(null);
  useEffect(()=>()=>{if(playback.current!==null)cancelAnimationFrame(playback.current);playback.current=null;const current=controller.current.operation;if(current)controller.current.finish(current.id);},[]);
  function start(ingredient:LabIngredient,grams:number,draft:MixtureDraft,commit:()=>void) {
    const operation=controller.current.accept(ingredient,grams,draft,commit);
    if(!operation)return;
    if(playback.current!==null)cancelAnimationFrame(playback.current);
    setFrame({operation,progress:0});
    const duration=(reduced ? .12 : pourDuration(grams))*1000;
    let started:number|null=null;
    // Motion layout projection can synchronously flush its shared update queue.
    // Use browser frames so React/layout commits cannot run the whole pour before paint.
    const update=(timestamp:number)=>{
      if(controller.current.operation?.id!==operation.id)return;
      started??=timestamp;
      const progress=Math.min(1,Math.max(0,(timestamp-started)/duration));
      setFrame({operation,progress});
      if(progress===1){controller.current.finish(operation.id);playback.current=null;}
      else playback.current=requestAnimationFrame(update);
    };
    playback.current=requestAnimationFrame(update);
  }
  function finish(){const operation=controller.current.operation;if(!operation)return;if(playback.current!==null)cancelAnimationFrame(playback.current);playback.current=null;if(controller.current.finish(operation.id))setFrame({operation,progress:1});}
  const active=Boolean(frame&&frame.progress<1);
  return {frame,active,reduced:Boolean(reduced),phase:frame?pourFrame(frame.progress).phase:'idle' as const,start,finish,isActive:()=>Boolean(controller.current.operation)};
}

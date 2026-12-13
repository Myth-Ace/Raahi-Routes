import React, {useRef,useState} from 'react'
import {Maximize2,ArrowLeft,ArrowRight,X} from 'lucide-react'

export function Gallery({pkg}){
  const dialog=useRef(null)
  const [active,setActive]=useState(0)
  const photos=pkg.gallery
  function move(step){setActive(i=>(i+step+photos.length)%photos.length)}
  return <>
    <div className="rr-pair">
      {photos.map((photo,i)=>
        <button key={photo} aria-label={'View photo '+(i+1)} data-testid={'gallery-thumb-'+i}
          onClick={()=>{setActive(i);dialog.current.showModal()}}>
          <img src={photo} alt={pkg.destination+' · '+(i+1)} data-testid={i===0?'gallery-main-image':undefined}/>
          <Maximize2/>
        </button>)}
    </div>
    <dialog ref={dialog} aria-label={pkg.destination+' photos'} className="rr-viewer"
       onClick={e=>{if(e.target===e.currentTarget)dialog.current.close()}}
       onKeyDown={e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)}}>
       <img src={photos[active]} alt={pkg.destination}/>
       <div className="rr-controls">
         <span aria-live="polite">{pkg.destination} &nbsp; {active+1} / {photos.length}</span>
         <button aria-label="Previous photo" onClick={()=>move(-1)}><ArrowLeft/></button>
         <button aria-label="Next photo" onClick={()=>move(1)}><ArrowRight/></button>
         <button aria-label="Close photos" onClick={()=>dialog.current.close()}><X/></button>
       </div>
    </dialog>
  </>
}

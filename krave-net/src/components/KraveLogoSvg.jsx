import LD from '../three/logoData.js';

const toPath=(shape)=>{
 const ring=pts=>pts.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(3)},${(-y).toFixed(3)}`).join('')+'Z';
 return ring(shape.p)+(shape.h?shape.h.map(ring).join(''):'');
};

const kPath=toPath(LD.K);
const nPath=toPath(LD.N);
const wPaths=LD.W.map(toPath);
const lPaths=LD.L.map(toPath);

export default function KraveLogoSvg({className=''}){
 return(
  <svg className={className} viewBox="-3.04 -1.06 6.09 2.60" fill="none" shapeRendering="geometricPrecision" aria-label="KRAVE NET">
   <defs>
    <linearGradient id="kn-k" x1="-1.8" y1="0" x2="0.5" y2="0" gradientUnits="userSpaceOnUse">
     <stop offset="0%" stopColor="#1ca8e8"/>
     <stop offset="65%" stopColor="#48d1ff"/>
     <stop offset="100%" stopColor="#a6eaff"/>
    </linearGradient>
    <linearGradient id="kn-n" x1="-0.2" y1="-1" x2="1.7" y2="1" gradientUnits="userSpaceOnUse">
     <stop offset="0%" stopColor="#eef6ff"/>
     <stop offset="100%" stopColor="#b8d4ee"/>
    </linearGradient>
    <linearGradient id="kn-w" x1="-3" y1="0" x2="3" y2="0" gradientUnits="userSpaceOnUse">
     <stop offset="0%" stopColor="#9be2ff"/>
     <stop offset="50%" stopColor="#eaf6ff"/>
     <stop offset="100%" stopColor="#9be2ff"/>
    </linearGradient>
   </defs>
   <path d={kPath} fill="url(#kn-k)" fillRule="evenodd"/>
   <path d={nPath} fill="url(#kn-n)" fillRule="evenodd"/>
   {wPaths.map((d,i)=><path key={i} d={d} fill="url(#kn-w)" fillRule="evenodd"/>)}
   {lPaths.map((d,i)=><path key={`l${i}`} d={d} fill="url(#kn-w)" fillRule="evenodd"/>)}
  </svg>
 );
}

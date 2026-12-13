// Chaupal emblem: an original crest — a village chaupal pavilion dome (chhatri) with kalash finial,
// a cornice set with the four seat colours, sun rays, the चौपाल wordmark in gold with a maroon edge,
// and a maroon ribbon. viewBox 0 0 300 186.
function emblemSVG(opts){
  opts=opts||{};
  const id=opts.id||'em';
  let rays='';
  for(let i=0;i<13;i++){const a=Math.PI+(i+0.5)*Math.PI/13,x1=150+44*Math.cos(a),y1=64+44*Math.sin(a),x2=150+92*Math.cos(a),y2=64+92*Math.sin(a);
    rays+=`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="#FFD36B" stroke-opacity="${i%2?0.35:0.7}" stroke-width="${i%2?3:5}" stroke-linecap="round"/>`}
  const word=opts.word||'चौपाल', sub=opts.sub||'Chaupal · Ludo';
  return `<svg viewBox="0 0 300 186" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Chaupal">
<defs>
 <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6D2"/><stop offset=".45" stop-color="#FFD04A"/><stop offset="1" stop-color="#E58A00"/></linearGradient>
 <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B87500"/><stop offset=".35" stop-color="#FFE38A"/><stop offset=".6" stop-color="#F4A300"/><stop offset="1" stop-color="#9A5F00"/></linearGradient>
 <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C8322A"/><stop offset="1" stop-color="#7A1712"/></linearGradient>
</defs>
${opts.noRays?'':rays}
<g stroke="#2B1D14" stroke-width="3" stroke-linejoin="round">
 <path d="M150 3v10" stroke-width="2.5"/>
 <circle cx="150" cy="5" r="3.2" fill="#F4A300" stroke-width="2"/>
 <path d="M143 20c0-5 3-7.5 7-7.5s7 2.5 7 7.5z" fill="url(#${id}d)" stroke-width="2.2"/>
 <path d="M116 60C116 40 133 33 141 22h18c8 11 25 18 25 38z" fill="url(#${id}d)"/>
 <path d="M131 58c1-12 6-22 12-30M169 58c-1-12-6-22-12-30M150 22v36" stroke="#9A5F00" stroke-width="1.6" fill="none"/>
 <rect x="104" y="58" width="92" height="14" rx="5" fill="url(#${id}r)"/>
 <path d="M112 72h76l-6 9h-64z" fill="#7A1712"/>
</g>
<circle cx="122" cy="65" r="3.6" fill="#D32F2F" stroke="#FFF4DE" stroke-width="1.4"/>
<circle cx="140" cy="65" r="3.6" fill="#2E7D32" stroke="#FFF4DE" stroke-width="1.4"/>
<circle cx="160" cy="65" r="3.6" fill="#F2A900" stroke="#FFF4DE" stroke-width="1.4"/>
<circle cx="178" cy="65" r="3.6" fill="#1E5BB8" stroke="#FFF4DE" stroke-width="1.4"/>
<g font-family="Poppins, 'Noto Sans Devanagari', sans-serif" font-weight="800" font-size="66" text-anchor="middle">
 <text x="150" y="146" fill="#2B1D14" stroke="#2B1D14" stroke-width="12" stroke-linejoin="round" transform="translate(0 5)">${word}</text>
 <text x="150" y="146" fill="url(#${id}g)" stroke="#7A1712" stroke-width="9" stroke-linejoin="round" paint-order="stroke">${word}</text>
</g>
<g stroke="#2B1D14" stroke-width="2.5" stroke-linejoin="round">
 <path d="M72 160h-14l7 9-7 9h22z" fill="#7A1712"/><path d="M228 160h14l-7 9 7 9h-22z" fill="#7A1712"/>
 <path d="M80 156h140v24H80z" fill="url(#${id}r)"/>
</g>
<text x="150" y="173.5" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="700" font-size="13.5" fill="#FFF4DE">${sub}</text>
</svg>`;
}
if (typeof module!=='undefined') module.exports={emblemSVG};

// Inline SVG dusk illustrations for Card 04 (Split Crystal City) and Card 05 (Floating Cloud Building).
// Zero external image dependencies.

export function CrystalCityArt({uid='c4'}){
 const sky=`cc-sky-${uid}`;
 const water=`cc-wat-${uid}`;
 const mist=`cc-mist-${uid}`;
 const spireMain=`cc-sp1-${uid}`;
 const spireSide=`cc-sp2-${uid}`;
 const spireGlow=`cc-spg-${uid}`;
 const horizonGlow=`cc-hor-${uid}`;
 return(
  <svg className="art-svg art-city" viewBox="0 0 280 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <defs>
    <linearGradient id={sky} x1="0%" y1="0%" x2="10%" y2="100%">
     <stop offset="0%" stopColor="#1b2d7a"/>
     <stop offset="28%" stopColor="#4561cc"/>
     <stop offset="52%" stopColor="#9474ea"/>
     <stop offset="70%" stopColor="#d9b4f8"/>
     <stop offset="74%" stopColor="#4658b6"/>
     <stop offset="100%" stopColor="#10153a"/>
    </linearGradient>
    <radialGradient id={horizonGlow} cx="52%" cy="68%" r="48%">
     <stop offset="0%" stopColor="#e2f7ff" stopOpacity="0.92"/>
     <stop offset="32%" stopColor="#9ac8ff" stopOpacity="0.56"/>
     <stop offset="68%" stopColor="#a178ff" stopOpacity="0.22"/>
     <stop offset="100%" stopColor="#1b2d7a" stopOpacity="0"/>
    </radialGradient>
    <linearGradient id={water} x1="0%" y1="0%" x2="0%" y2="100%">
     <stop offset="0%" stopColor="#263882"/>
     <stop offset="24%" stopColor="#1a2258"/>
     <stop offset="68%" stopColor="#10143b"/>
     <stop offset="100%" stopColor="#080a22"/>
    </linearGradient>
    <linearGradient id={spireMain} x1="0%" y1="0%" x2="100%" y2="100%">
     <stop offset="0%" stopColor="#eefaff"/>
     <stop offset="24%" stopColor="#7ed6ff"/>
     <stop offset="56%" stopColor="#586ce6"/>
     <stop offset="100%" stopColor="#1e1c5c"/>
    </linearGradient>
    <linearGradient id={spireSide} x1="0%" y1="0%" x2="100%" y2="100%">
     <stop offset="0%" stopColor="#b2d8ff" stopOpacity="0.9"/>
     <stop offset="45%" stopColor="#4850b8" stopOpacity="0.92"/>
     <stop offset="100%" stopColor="#191642" stopOpacity="0.96"/>
    </linearGradient>
    <linearGradient id={spireGlow} x1="50%" y1="0%" x2="50%" y2="100%">
     <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95"/>
     <stop offset="40%" stopColor="#86ebff" stopOpacity="0.72"/>
     <stop offset="100%" stopColor="#7462ff" stopOpacity="0"/>
    </linearGradient>
    <linearGradient id={mist} x1="0%" y1="0%" x2="100%" y2="0%">
     <stop offset="0%" stopColor="#c4a6ff" stopOpacity="0"/>
     <stop offset="35%" stopColor="#e8e2ff" stopOpacity="0.46"/>
     <stop offset="70%" stopColor="#a0dbff" stopOpacity="0.34"/>
     <stop offset="100%" stopColor="#c4a6ff" stopOpacity="0"/>
    </linearGradient>
    <filter id={`cc-blur-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
     <feGaussianBlur stdDeviation="5"/>
    </filter>
   </defs>

   {/* Dusk sky & bright horizon haze */}
   <rect x="0" y="0" width="280" height="420" fill={`url(#${sky})`}/>
   <ellipse cx="164" cy="276" rx="156" ry="118" fill={`url(#${horizonGlow})`} filter={`url(#cc-blur-${uid})`}/>

   {/* Soft high dusk clouds */}
   <g className="art-mist-a" opacity="0.34">
    <ellipse cx="92" cy="108" rx="98" ry="42" fill="#9ea6ff" filter={`url(#cc-blur-${uid})`}/>
    <ellipse cx="222" cy="144" rx="108" ry="44" fill="#d0b2ff" filter={`url(#cc-blur-${uid})`}/>
   </g>

   {/* Distant crystal skyline (parallax layer 1) */}
   <g className="art-layer-far" opacity="0.78">
    <polygon points="36,294 44,218 52,294" fill="#3b4ba8"/>
    <polygon points="56,294 64,196 74,294" fill="#4b5bc2"/>
    <polygon points="78,294 86,232 94,294" fill="#354496"/>
    <polygon points="184,294 194,204 206,294" fill="#4957bd"/>
    <polygon points="204,294 214,228 224,294" fill="#3a4396"/>
    <polygon points="222,294 234,178 246,294" fill="#5d68d4"/>
    <polygon points="244,294 256,220 268,294" fill="#384094"/>
    <polygon points="108,294 122,190 134,294" fill="#5560c9"/>
   </g>

   {/* Mid flanking towers & arched bridges (parallax layer 2) */}
   <g className="art-layer-mid">
    <polygon points="94,294 106,162 118,294" fill={`url(#${spireSide})`}/>
    <polygon points="106,162 110,294 118,294" fill="#232466" opacity="0.65"/>
    <polygon points="196,294 210,174 222,294" fill={`url(#${spireSide})`}/>
    <polygon points="210,174 214,294 222,294" fill="#1e1f56" opacity="0.7"/>
    <path d="M 104 252 Q 134 234 156 250" stroke="#76c6ff" strokeWidth="1.2" fill="none" opacity="0.65"/>
    <path d="M 164 258 Q 190 242 214 256" stroke="#c09eff" strokeWidth="1.1" fill="none" opacity="0.58"/>
   </g>

   {/* Hero central crystal spire (parallax layer 3) */}
   <g className="art-layer-hero">
    <line x1="158" y1="54" x2="158" y2="294" stroke={`url(#${spireGlow})`} strokeWidth="18" opacity="0.34" filter={`url(#cc-blur-${uid})`}/>
    <polygon points="158,36 164,124 176,176 184,294 132,294 140,176 152,124" fill={`url(#${spireMain})`}/>
    <polygon points="158,36 164,124 176,176 184,294 158,294" fill="#1f2568" opacity="0.58"/>
    <polygon points="158,36 154,148 148,294 158,294" fill="#d8f6ff" opacity="0.62"/>
    <polygon points="158,108 188,204 174,294 158,294" fill="#4658c8" opacity="0.75"/>
    <polygon points="158,128 128,220 140,294 158,294" fill="#88d0ff" opacity="0.52"/>
    <line x1="158" y1="22" x2="158" y2="294" stroke="#eaffff" strokeWidth="1.6" opacity="0.92"/>
    <line x1="146" y1="186" x2="146" y2="290" stroke="#9be4ff" strokeWidth="1.1" opacity="0.68"/>
    <line x1="170" y1="194" x2="170" y2="290" stroke="#b69eff" strokeWidth="1.0" opacity="0.62"/>
    <rect x="136" y="238" width="44" height="56" rx="2" fill="#222a72" opacity="0.7"/>
    {/* Crystal glow rings / buttresses */}
    <ellipse cx="158" cy="184" rx="18" ry="4" fill="none" stroke="#a6f2ff" strokeWidth="1.2" opacity="0.82"/>
    <ellipse cx="158" cy="222" rx="26" ry="5" fill="none" stroke="#c89eff" strokeWidth="1.0" opacity="0.66"/>
   </g>

   {/* Twinkling tower windows & dusk stars */}
   <g className="art-twinkles">
    <circle className="tw tw-1" cx="158" cy="36" r="2.6" fill="#ffffff"/>
    <circle className="tw tw-2" cx="151" cy="166" r="1.6" fill="#a8f5ff"/>
    <circle className="tw tw-3" cx="166" cy="212" r="1.8" fill="#ffd8ff"/>
    <circle className="tw tw-4" cx="106" cy="164" r="1.8" fill="#b4eeff"/>
    <circle className="tw tw-5" cx="234" cy="180" r="1.9" fill="#e6f8ff"/>
    <circle className="tw tw-2" cx="84" cy="86" r="1.4" fill="#eef4ff"/>
    <circle className="tw tw-4" cx="222" cy="74" r="1.2" fill="#d8eeff"/>
    <circle className="tw tw-3" cx="192" cy="108" r="1.3" fill="#ffffff"/>
    <circle className="tw tw-1" cx="122" cy="128" r="1.1" fill="#d6d8ff"/>
    <circle className="tw tw-5" cx="146" cy="256" r="1.5" fill="#9df2ff"/>
    <circle className="tw tw-1" cx="168" cy="264" r="1.4" fill="#b6d6ff"/>
    <circle className="tw tw-3" cx="208" cy="236" r="1.3" fill="#9ef2ff"/>
   </g>

   {/* Reflective water base */}
   <rect x="0" y="294" width="280" height="126" fill={`url(#${water})`}/>
   <g opacity="0.52">
    <polygon points="158,294 184,294 176,368 158,412 140,368 132,294" fill={`url(#${spireGlow})`} opacity="0.45"/>
    <rect x="149" y="294" width="18" height="114" fill="#76d6ff" opacity="0.24" filter={`url(#cc-blur-${uid})`}/>
    <polygon points="106,362 96,294 116,294" fill="#6d92ff" opacity="0.22"/>
    <polygon points="210,360 198,294 222,294" fill="#8f7aff" opacity="0.24"/>
   </g>
   {/* Crisp horizontal water shimmer lines */}
   <g strokeLinecap="round" opacity="0.62">
    <line x1="126" y1="304" x2="190" y2="304" stroke="#b6f0ff" strokeWidth="1.4"/>
    <line x1="88" y1="316" x2="136" y2="316" stroke="#8cb6ff" strokeWidth="1.0" opacity="0.6"/>
    <line x1="138" y1="322" x2="180" y2="322" stroke="#d8b8ff" strokeWidth="1.2"/>
    <line x1="146" y1="340" x2="174" y2="340" stroke="#9cf2ff" strokeWidth="1.4"/>
    <line x1="112" y1="358" x2="210" y2="358" stroke="#6d86ff" strokeWidth="1.0" opacity="0.45"/>
    <line x1="150" y1="378" x2="168" y2="378" stroke="#a6eaff" strokeWidth="1.2" opacity="0.5"/>
   </g>

   {/* Drifting horizon mist bands */}
   <rect className="art-mist-b" x="-30" y="276" width="340" height="32" fill={`url(#${mist})`} filter={`url(#cc-blur-${uid})`}/>
  </svg>
 );
}

export function CloudBuildingArt({uid='c5'}){
 const sky=`cb-sky-${uid}`;
 const hull=`cb-hull-${uid}`;
 const hullDark=`cb-hdk-${uid}`;
 const atrium=`cb-atr-${uid}`;
 const strip=`cb-str-${uid}`;
 const cloudLit=`cb-cl1-${uid}`;
 const cloudDeep=`cb-cl2-${uid}`;
 const glow=`cb-glw-${uid}`;
 return(
  <svg className="art-svg art-cloud-bldg" viewBox="0 0 420 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <defs>
    <linearGradient id={sky} x1="0%" y1="0%" x2="100%" y2="100%">
     <stop offset="0%" stopColor="#355ec9"/>
     <stop offset="44%" stopColor="#7296ee"/>
     <stop offset="76%" stopColor="#b5c2ff"/>
     <stop offset="100%" stopColor="#e8c8fa"/>
    </linearGradient>
    <radialGradient id={glow} cx="52%" cy="66%" r="50%">
     <stop offset="0%" stopColor="#7bf0ff" stopOpacity="0.52"/>
     <stop offset="45%" stopColor="#7f7dff" stopOpacity="0.22"/>
     <stop offset="100%" stopColor="#355ec9" stopOpacity="0"/>
    </radialGradient>
    <linearGradient id={hull} x1="0%" y1="0%" x2="100%" y2="100%">
     <stop offset="0%" stopColor="#aeb8ef"/>
     <stop offset="32%" stopColor="#5a65b0"/>
     <stop offset="74%" stopColor="#262863"/>
     <stop offset="100%" stopColor="#121338"/>
    </linearGradient>
    <linearGradient id={hullDark} x1="0%" y1="0%" x2="100%" y2="100%">
     <stop offset="0%" stopColor="#434b8c"/>
     <stop offset="60%" stopColor="#1a1c4a"/>
     <stop offset="100%" stopColor="#0d0e2a"/>
    </linearGradient>
    <linearGradient id={atrium} x1="0%" y1="0%" x2="0%" y2="100%">
     <stop offset="0%" stopColor="#1a2c6b"/>
     <stop offset="55%" stopColor="#0c153a"/>
     <stop offset="100%" stopColor="#244286"/>
    </linearGradient>
    <linearGradient id={strip} x1="0%" y1="0%" x2="100%" y2="0%">
     <stop offset="0%" stopColor="#5de6ff" stopOpacity="0.2"/>
     <stop offset="40%" stopColor="#a8f8ff"/>
     <stop offset="75%" stopColor="#56d8ff"/>
     <stop offset="100%" stopColor="#9f9eff" stopOpacity="0.4"/>
    </linearGradient>
    <linearGradient id={cloudLit} x1="0%" y1="0%" x2="0%" y2="100%">
     <stop offset="0%" stopColor="#f0ebff"/>
     <stop offset="48%" stopColor="#a8b4f4"/>
     <stop offset="100%" stopColor="#4b4b9e"/>
    </linearGradient>
    <linearGradient id={cloudDeep} x1="0%" y1="0%" x2="0%" y2="100%">
     <stop offset="0%" stopColor="#b9b5f2"/>
     <stop offset="52%" stopColor="#655cb0"/>
     <stop offset="100%" stopColor="#2d2968"/>
    </linearGradient>
    <filter id={`cb-blur-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
     <feGaussianBlur stdDeviation="4"/>
    </filter>
   </defs>

   {/* Dusk sky */}
   <rect x="0" y="0" width="420" height="260" fill={`url(#${sky})`}/>
   <ellipse cx="222" cy="176" rx="190" ry="96" fill={`url(#${glow})`}/>

   {/* Distant faint spires rising from mist on right */}
   <g opacity="0.42">
    <polygon points="338,196 346,120 354,196" fill="#9ba2ec"/>
    <polygon points="356,196 364,96 372,196" fill="#c0bdf8"/>
    <polygon points="374,196 382,138 390,196" fill="#8d8fd8"/>
   </g>

   {/* Back drifting cloud bank */}
   <g className="art-cloud-back">
    <path d="M-20,210 Q18,166 64,182 Q106,136 168,162 Q212,150 256,178 Q304,148 358,176 Q400,162 440,196 L440,260 L-20,260 Z" fill={`url(#${cloudLit})`} opacity="0.88"/>
   </g>

   {/* Sleek curved futuristic building floating above clouds */}
   <g className="art-bldg-group">
    {/* Soft cyan-violet underside reflection */}
    <ellipse cx="228" cy="186" rx="92" ry="18" fill="#6deeff" opacity="0.32" filter={`url(#cb-blur-${uid})`}/>

    {/* Lower podium / hovering keel */}
    <path d="M138,174 Q224,202 316,170 L328,158 Q232,182 128,158 Z" fill={`url(#${hullDark})`}/>
    <path d="M136,166 Q230,192 320,162" stroke={`url(#${strip})`} strokeWidth="2.4" fill="none"/>

    {/* Outer sweeping metallic ribbon shell */}
    <path d="M126,158 C128,94 188,52 268,48 C312,46 336,68 332,102 C328,136 286,160 228,164 C180,167 148,162 126,158 Z" fill={`url(#${hull})`}/>

    {/* Recessed dark glass atrium */}
    <path d="M148,152 C154,104 202,74 268,72 C300,71 316,86 312,110 C306,134 268,152 222,154 C186,156 164,154 148,152 Z" fill={`url(#${atrium})`}/>

    {/* Interior deck tiers + cyan LED strip bands */}
    <path d="M158,136 Q230,122 308,116" stroke={`url(#${strip})`} strokeWidth="2.2" fill="none"/>
    <path d="M170,118 Q236,102 312,96" stroke="#85ecff" strokeWidth="1.6" fill="none" opacity="0.88"/>
    <path d="M192,98 Q246,84 306,82" stroke="#d0d8ff" strokeWidth="1.2" fill="none" opacity="0.72"/>

    {/* Secondary diagonal outer arch wrapping over atrium */}
    <path d="M136,158 C156,112 208,68 278,56 C308,51 326,64 328,84 C308,74 274,78 234,94 C190,112 162,138 148,162 Z" fill={`url(#${hull})`} opacity="0.96"/>
    <path d="M140,158 C162,112 212,72 280,60" stroke="#9cf2ff" strokeWidth="2.0" fill="none" opacity="0.92"/>
    <path d="M126,158 C128,96 186,54 266,50 C310,48 334,68 330,98" stroke="#d8e4ff" strokeWidth="1.4" fill="none" opacity="0.68"/>

    {/* Upper wing arc highlight */}
    <path d="M180,68 C222,42 280,36 318,52 C292,48 250,52 214,68 Z" fill="#c9d4ff" opacity="0.72"/>

    {/* Crisp glowing dots along rim */}
    <circle className="tw tw-2" cx="294" cy="70" r="1.8" fill="#c8ffff"/>
    <circle className="tw tw-4" cx="196" cy="128" r="1.5" fill="#92f0ff"/>
    <circle className="tw tw-1" cx="268" cy="120" r="1.6" fill="#ffffff"/>
   </g>

   {/* Foreground soft cloud puffs cradling building base */}
   <g className="art-cloud-front">
    <path d="M-24,230 Q26,182 88,202 Q132,172 192,196 Q244,182 296,204 Q346,178 440,214 L440,264 L-24,264 Z" fill={`url(#${cloudDeep})`} opacity="0.94"/>
    <path d="M-10,236 Q38,204 94,218 Q154,198 206,214 Q266,196 322,220 Q378,204 432,232 L432,264 L-10,264 Z" fill="#2d2466" opacity="0.48"/>
   </g>
  </svg>
 );
}

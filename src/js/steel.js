// Each unit is a screen coordinate, independent from real plant geometry.
const gradient = (id, stops, horizontal = false) =>
  `<linearGradient id="${id}" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}">${stops.map((color,i) => `<stop offset="${i/(stops.length-1)}" stop-color="${color}"/>`).join('')}</linearGradient>`;
const repeat = (count, make) => Array.from({length:count},(_,i)=>make(i)).join('');

function bin(id, body, edge, side, stripe) {
  return `<g id="${id}">
    <path fill="#050b12" d="M-30 0v-32l9-11h42l10 11V1z"/>
    <path fill="${edge}" d="M-29-5v-28l9-12h40l9 12v28z"/>
    <path fill="url(#${body})" d="M-28-5v-27l9-11h38l9 11v27z"/>
    <path d="M-28-32h56M-28-29h56" stroke="${edge}" stroke-opacity=".8"/>
    <path fill="${side}" d="M16-42h3l9 11v26H16z" opacity=".5"/>
    <path d="M-26-6v-23l8-12h35l8 12v23" stroke="${side}" stroke-width="1.3" fill="none"/>
    <path d="M-20-6v-24l5-13M18-6v-24l-4-13" stroke="${stripe}" stroke-width="3" fill="none"/>
    <path d="M-18-6v-24l5-13M20-6v-24l-4-13" stroke="${edge}" stroke-opacity=".72" fill="none"/>
    <path d="M-23-8h46" stroke="${edge}" opacity=".9"/>
    <path stroke="${side}" opacity=".36" d="M-13-8v-19M-9-8v-19M-5-8v-19M-1-8v-19M3-8v-19M7-8v-19M11-8v-19M15-8v-19"/>
    <path d="M-16-25H-4v8h-12z" fill="#e1e6e7"/>
    <path stroke="#3c4a59" d="M-14-23h8m-8 2h7m-7 2h3"/>
    <path d="M-30-5h60v5h-60z" fill="#3e5265"/>
    <path d="M-30-5h60M-28-2h5m6 0h5m6 0h5m6 0h5m6 0h5" stroke="${edge}"/>
  </g>`;
}

function frame(id, bright, shade, face) {
  return `<g id="post${id}">
    <rect x="-7" y="-280" width="15" height="279" rx="1.8" fill="#090e17" stroke="#101925" stroke-width="2"/>
    <rect x="-6" y="-277" width="11" height="274" fill="${face}"/>
    <path d="M-6-276V-7M2-276V-5" stroke="${bright}" stroke-width="1.6"/>
    <path d="M0-276V-6M5-273V-6" stroke="${shade}" stroke-width="2"/>
    <path d="M-3-256V-32" stroke="${shade}" stroke-width="1" stroke-dasharray="2 5"/>
    ${repeat(4,i=>`<g transform="translate(0 ${-265+i*78})"><path d="M-6 0h11v5H-6Z" fill="${shade}"/><path d="M-6 1h9" stroke="${bright}"/><circle r="1" cx="-2" cy="3" fill="#16202b"/></g>`)}
    <rect x="-8" y="-38" width="15" height="36" fill="#202a36" stroke="#0b151d"/>
    <path d="M-6-36H4v31H-6z" fill="url(#caution)"/>
    <path d="M-5-276h10v9H-5z" fill="#1a2738"/>
    <rect x="-3" y="-275" width="6" height="5" fill="#d8f9ff"/>
  </g>`;
}
export function defs() {
  return `<defs>
    ${gradient('atmos',['#111e2b','#0a121f','#172a3b'])}
    ${gradient('deck',['#142333','#0d1724','#0c1420'])}
    ${gradient('panel',['#070e19','#101c2c','#182638'])}
    ${gradient('beam',['#75889a','#3c536b','#2c4056','#182639'])}
    ${gradient('pole',['#1c2f40','#5e7184','#34485e','#21334b','#132339'],true)}
    ${gradient('crate',['#b7c9dc','#a0b5c9','#6f8aa5','#496584'])}
    ${gradient('silver',['#dee5eb','#b3becc','#8e9eac','#5f7084'])}
    ${gradient('gold',['#ffc971','#ffa82d','#ef7121','#b34612'])}
    ${gradient('rubber',['#a2b3c2','#4b6073','#151f29','#516479'],true)}
    ${gradient('sill',['#7b8b9b','#27374b','#0f1824','#394d60','#152233'])}
    <pattern id="dots" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".82" fill="#6e95b1" opacity=".19"/></pattern>
    <pattern id="caution" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
      <rect width="10" height="10" fill="#171e25"/><rect width="5" height="10" fill="#eeb048"/>
    </pattern>
    <pattern id="sleepers" width="30" height="12" patternUnits="userSpaceOnUse"><path d="M3 0h9l2 12H1z" fill="#35475a"/><path d="M4 0h6" stroke="#78899b" stroke-width="2"/></pattern>
    ${bin('cargo0','crate','#c0d0dd','#36485d','#425972')}
    ${bin('cargo1','silver','#dae6ee','#465569','#4f6578')}
    ${bin('cargo2','gold','#ffe4a9','#7e3813','#804115')}
    ${frame('0','#ffc174','#a3400e','#ff832b')}
    ${frame('1','#83e0ff','#195481','#36a9eb')}
    <g id="bay">
      <rect x="-36" y="-55" width="72" height="57" fill="url(#panel)"/>
      <path d="M-34-53l68 51m0-51-68 51" stroke="#27384c" fill="none" opacity=".78" stroke-width="1.8"/>
      <path d="M-34-53l8 6h52l8-6M-34 0l8-8h52l8 8" stroke="#273649" fill="none"/>
      <path d="M-36 1h72v6h-72z" fill="url(#beam)"/>
      <path d="M-36 1h72" stroke="#8194ac"/>
      <path d="M-30 4h5m50 0h5" stroke="#c6d1db"/>
    </g>
    <g id="rollers">
      <path d="M-34-1h68v12h-68z" fill="#111927" stroke="#53677b"/>
      ${repeat(11,i=>`<rect x="${-32+i*6}" y="0" width="5" height="8" rx="1" fill="url(#rubber)"/>`)}
      <rect x="-33" y="9" width="66" height="4" fill="url(#beam)"/>
    </g>
  </defs>`;
}

export function rack(zone, start) {
  return `<g>
    <g transform="translate(${start+114} 29)">
      <path stroke="#34465b" d="M-148 0h91m114 0h91"/>
      <path fill="#63778b" d="M-149-2h4v4h-4zM145-2h4v4h-4z"/>
      <text y="5" font-size="17" font-weight="750" fill="#e6ecf5">${zone} 구역</text>
    </g>
    <path d="M${start-42} 86h312v265h-312z" fill="#050a12" stroke="#223448" stroke-width="3"/>
    ${repeat(4,k=>`<text x="${start+k*76}" y="61" font-size="14" fill="#91a2ba">0${k+1}</text>`)}
    ${repeat(5,k=>`<g transform="translate(${start+k*76-38} 0)">
      <rect x="-4" y="86" width="8" height="261" fill="url(#pole)"/>
      <path stroke="#8496a8" opacity=".62" d="M-2 94v248"/><path d="M1 96v246" stroke="#243247" stroke-width="2" stroke-dasharray="3 6"/>
      <rect x="-6" y="343" width="12" height="8" fill="#58697a"/></g>`)}
    <path d="M${start-43} 81h314v10h-314z" fill="url(#beam)" stroke="#344b63"/>
    <path d="M${start-43} 81l5-5h303l6 5z" fill="#435a6c" stroke="#526d81"/>
    <path d="M${start-41} 82h310" stroke="#8294aa"/>
    ${repeat(4,k=>`<g transform="translate(${start+76*k} 86)"><rect x="-15" y="-1" width="30" height="2.6" rx="1" fill="#d5e5f3" opacity=".86"/>
      <path d="M-10 2h20l12 18h-44z" fill="#96c8ff" opacity=".044"/></g>`)}
    <rect x="${start-43}" y="345" width="314" height="9" fill="url(#sill)"/>
  </g>`;
}
export function floor() {
  return `<rect width="1200" height="467" fill="url(#atmos)"/><rect width="1200" height="467" fill="url(#dots)"/>
    <path d="M0 331h1200v136H0z" fill="url(#deck)"/>
    <g stroke="#445b73" stroke-width="1" opacity=".34">
      ${repeat(33,k=>`<path d="M${k*40-40} 331l${(k-16)*12} 136"/>`)}
      ${[337,346,360,378,404,442].map(y=>`<path d="M0 ${y}h1200"/>`).join('')}
    </g><path d="M0 331h1200" stroke="#445972"/>
    <rect x="20" y="368" width="1160" height="35" fill="#0b131e"/>
    <rect x="20" y="374" width="1160" height="22" fill="url(#sleepers)" opacity=".65"/>
    ${[367,394].map(y=>`<rect x="17" y="${y}" width="1166" height="9" fill="url(#sill)"/><path d="M19 ${y+1}h1162" stroke="#8c9fb1"/>`).join('')}
    <path d="M16 411h1168" stroke="#516276" stroke-width="1.8" stroke-dasharray="11 7"/>
    ${[52,1148].map((x,i)=>`<g transform="translate(${x} 338)">
      <rect x="-36" y="-3" width="72" height="22" rx="2" fill="#344a60" stroke="#18283c"/>
      <use href="#rollers"/><path d="M-31 17h15M16 17h15" stroke="#ffc258" stroke-width="3"/>
      <path d="M-25-3v-17h-5v-19h20v19h-8v17z" fill="#263c4f" stroke="#7a8da0"/>
      <path fill="#62edcc" d="M-27-36h14v11h-14z"/><path d="M-25-33h8m-8 3h10" stroke="#134e50"/>
      <path stroke="#435e71" stroke-width="4" d="M25-3v-28"/><rect x="22" y="-33" width="6" height="10" rx="2" fill="#50dfad"/>
      <text y="103" font-size="15" font-weight="700" fill="#acbfd0">WS-0${i+1}</text>
    </g>`).join('')}
    ${repeat(4,i=>`<text x="52" y="${121+62*i}" fill="#91a2b8" font-size="14">${4-i}F</text><text x="1148" y="${121+62*i}" fill="#91a2b8" font-size="14">${4-i}F</text>`)}
  `;
}

export function crane(lane) {
  const left = lane === 0;
  const main = left ? '#ff8e32' : '#46bafb';
  const light = left ? '#ffd597' : '#a0edff';
  const low = left ? '#9d420d' : '#1d5486';
  return `<g class="crane" id="car${lane}" color="${main}">
    <ellipse cx="0" cy="391" rx="54" ry="12" fill="#060911" opacity=".8"/>
    <path d="M-37 98H37V377H-37Z" fill="#020915" opacity=".24"/>
    <path d="M-25 91v275m50 0V91" fill="none" stroke="#adb4b7" stroke-width="2"/>
    <g class="lift">
      <path d="M-33-17h66V9h-66z" fill="#121d28" stroke="#506477"/>
      <use href="#rollers"/>
      <path d="M-32 10h64v9h-64Z" fill="currentColor" stroke="#0d1420"/>
      <path d="M-19 12h38v5h-38Z" fill="url(#caution)"/>
      <use class="load" href="#cargo2" transform="scale(1.03)"/>
      <path d="M-31 12h7v4h-7zm55 0h7v4h-7z" fill="#66ffd2"/>
    </g>
    <g transform="translate(0 369)"><use href="#post${lane}" x="-33"/><use href="#post${lane}" x="33"/></g>
    <path d="M-41 77h82v18h-82Z" stroke="#111923" stroke-width="3" fill="currentColor"/>
    <path d="M-41 78h82" stroke="${light}" stroke-width="2"/>
    <path d="M-41 92h82" stroke="${low}" stroke-width="4"/>
    <path d="M-28 81h56v8h-56z" fill="url(#caution)"/>
    <path d="M-33 76v-8h12v8m42 0v-8h12v8" stroke="#182437" stroke-width="3" fill="#465767"/>
    <rect class="signal" x="-5" y="65" width="10" height="10" rx="3" fill="#43f7ad"/>
    <path d="M-39 371v-7h78v7l6 4v14h-90v-14z" fill="currentColor" stroke="#101b26" stroke-width="2"/>
    <rect x="-29" y="369" width="58" height="18" rx="2" fill="#233549" stroke="#526477"/>
    <path stroke="#72889a" stroke-width="1.8" d="M-25 373H-9m-16 4H-9m-16 4H-9m20-8h12m-12 4h12m-12 4h12"/>
    <circle cx="0" cy="378" r="6.5" fill="url(#beam)" stroke="#06111c"/><circle cy="378" r="3" fill="#90a0ac"/>
    <path d="M-44 376h11v7h-11zm77 0h11v7H33z" fill="#fff7c2"/>
    ${[-26,26].map(x=>`<circle cx="${x}" cy="392" r="7" stroke="#0a131e" stroke-width="3" fill="url(#beam)"/>`).join('')}
    <g transform="translate(0 434)"><path d="M-42-14h34l8-8 8 8h34v28h-84z" fill="#111c2a" stroke="currentColor" stroke-width="1.6"/>
      <text y="5.5" fill="currentColor" font-weight="800" font-size="16">ETV-0${lane+1}</text></g>
  </g>`;
}

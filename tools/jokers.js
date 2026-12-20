// Original two-tone court mascots. Output is standalone SVG for the offline WebView.
const fs=require('fs'),path=require('path');
const output=path.join(__dirname,'../app/src/main/assets');
function joker(big){
  const [ink,deep,mid,light,edge,metal,shine,gem]=big?
    ['#7f1118','#b40319','#f22a23','#ff9561','#ac500c','#ffad0a','#fff69b','#009e84']:
    ['#122039','#192443','#354c78','#8fa9dc','#405780','#aabedd','#fff','#287dfa'];
  const bell=(x,y,r=7)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#bell)" stroke="${edge}" stroke-width="1.7"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none" stroke-linejoin="round" stroke-linecap="round">
<defs>
  <linearGradient id="cloth" x2="0.32" y2="1"><stop stop-color="${light}"/><stop offset=".38" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></linearGradient>
  <linearGradient id="trim" x2="0.15" y2="1"><stop stop-color="${shine}"/><stop offset=".47" stop-color="${metal}"/><stop offset=".8" stop-color="${edge}"/><stop offset="1" stop-color="${metal}"/></linearGradient>
  <radialGradient id="bell" cx=".34" cy=".25" r=".72"><stop stop-color="white"/><stop offset=".24" stop-color="${shine}"/><stop offset=".73" stop-color="${metal}"/><stop offset="1" stop-color="${edge}"/></radialGradient>
  <radialGradient id="face" cx=".48" cy=".31" r=".7"><stop stop-color="#fffef2"/><stop offset=".66" stop-color="#ffe5be"/><stop offset="1" stop-color="#f79661"/></radialGradient>
  <radialGradient id="nose" cx=".35" cy=".25" r=".72"><stop stop-color="#ffd09c"/><stop offset=".45" stop-color="#ff4835"/><stop offset="1" stop-color="#ce0926"/></radialGradient>
</defs>
<g stroke="${ink}" stroke-width="3">
  <path fill="url(#cloth)" d="M79 113Q54 110 22 126Q48 126 50 149L78 136L113 149Q109 131 138 124Q113 108 79 113Z"/>
  <path fill="url(#trim)" d="M25 124Q44 131 50 149Q72 146 80 133Q96 151 112 149Q116 134 135 124Q116 127 102 118L79 129L51 117Z"/>
  <path fill="url(#cloth)" d="M50 113L79 153L110 115Z"/>
  <path fill="${ink}" d="M45 62Q23 72 35 92Q24 109 43 116Q62 121 80 109Q122 132 129 106Q139 95 123 83Q132 67 112 55Z"/>
</g>
${bell(80,146,10)}
<g transform="rotate(${big?-5:6} 80 84)">
  <path fill="url(#face)" stroke="#8a3624" stroke-width="2.8" d="M45 83C24 75 30 108 46 105C60 141 105 140 116 104C132 110 138 76 117 83L116 58H44Z"/>
  <path fill="#763024" stroke="#481c29" stroke-width="2" d="M38 84Q55 82 57 63Q72 81 91 62Q98 76 107 74Q108 84 120 86L124 54L37 55Z"/>
  <g fill="#ff7960" opacity=".68"><ellipse cx="54" cy="103" rx="9" ry="5"/><ellipse cx="106" cy="103" rx="9" ry="5"/></g>
  <path d="M59 105Q78 116 101 104Q82 142 59 105Z" fill="#6e1324" stroke="#762126" stroke-width="2"/>
  <path d="M70 117Q80 111 91 117Q82 128 70 117Z" fill="#ff6d64"/>
  <g stroke="#3c1920" stroke-width="5">
    <path d="M50 93Q58 77 68 92"/>
    ${big?'<path d="M92 92Q102 77 110 93"/>':'<ellipse cx="101" cy="89" rx="5" ry="7" fill="#502638"/><circle cx="99" cy="86" r="3" fill="white" stroke="none"/>'}
  </g>
  <ellipse cx="80" cy="97" rx="11" ry="8.5" fill="url(#nose)" stroke="#a5201d" stroke-width="1.5"/>
  <g stroke="${ink}" stroke-width="3.5">
    <path fill="url(#cloth)" d="M28 66Q9 58 10 96C-7 29 33 14 64 40L81 54L108 30Q164 9 150 94Q146 52 128 66L118 81Q76 54 41 82Z"/>
    <path fill="url(#trim)" d="M50 66Q3 14 11 94Q15 42 39 81ZM109 64Q156 10 150 94Q144 45 121 80Z"/>
    <path fill="url(#cloth)" d="M48 61Q52 4 111 12Q89 23 115 60Z"/>
    <path fill="url(#trim)" d="M68 56Q64 20 108 12Q79 25 90 58Z"/>
  </g>
  ${bell(12,93,8)}${bell(148,93,8)}${bell(111,12,8)}
  ${big?`<path stroke="${edge}" stroke-width="2.6" fill="url(#trim)" d="M45 63L39 31L63 45L79 18L97 44L123 29L115 62Z"/>${bell(40,31,5)}${bell(79,19,5)}${bell(122,29,5)}`:''}
  <path d="M37 66Q73 44 122 64L119 78Q75 60 40 78Z" fill="url(#trim)" stroke="${edge}" stroke-width="2.5"/>
  <path d="M41 67Q78 51 118 65" stroke="${shine}" stroke-width="3"/>
  <path d="M80 43L94 59L80 75L65 59Z" fill="${gem}" stroke="${shine}" stroke-width="3"/>
  <path d="M80 47V60L70 59Z" fill="white" opacity=".74"/>
</g></svg>`;
}
for(const size of ['big','small'])fs.writeFileSync(path.join(output,'joker-'+size+'.svg'),joker(size==='big'));

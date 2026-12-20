// Original tile faces. Keep the touch box and the outer edge identical.
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'../app/src/main/assets/tiles');
fs.mkdirSync(dir,{recursive:true});
const red='#c11c19',green='#006033',black='#13191a',blue='#123b72',ivory='#fffbeb';
const shape=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
const ring=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const g=(x,y,body,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+body+'</g>';
const ink=(txt,x,y,size,c,weight=2)=>'<text x="'+x+'" y="'+y+'" font-family="serif" font-weight="900" font-size="'+size+'" stroke="'+c+'" stroke-width="'+weight+'" fill="'+c+'" text-anchor="middle">'+txt+'</text>';
const numerals=[
'M10 32 Q46 30 72 24 Q86 20 91 32 Q92 37 79 36 Q47 36 20 42 Q12 42 10 32',
'M23 17 L70 9 Q81 9 80 18 L31 25 Q22 24 23 17 M9 45 Q48 40 78 36 Q89 36 92 48 L76 47 L17 55 Q10 53 9 45',
'M22 10 L68 3 Q83 3 79 11 L30 18 Q23 17 22 10 M28 28 L65 20 Q76 20 75 29 L35 36 Q28 35 28 28 M8 49 Q48 43 77 40 Q89 40 92 51 L71 50 L16 58 Q11 56 8 49'
];
const layouts=[
[[50,62]],[[50,34],[50,90]],[[26,25],[50,62],[74,99]],
[[27,34],[73,34],[27,90],[73,90]],[[26,25],[74,25],[50,62],[26,99],[74,99]],
[[28,24],[72,24],[28,62],[72,62],[28,100],[72,100]],
[[20,17],[50,32],[80,47],[29,75],[71,75],[29,106],[71,106]],
[[28,17],[72,17],[28,47],[72,47],[28,77],[72,77],[28,107],[72,107]],
Array.from({length:9},(_,i)=>[19+i%3*31,24+Math.floor(i/3)*38])];
function dot(c,n){
 let r=[0,25,18,21,18,17.5,14.6,14.6,14.5][n-1];
 return ring(0,0,r,c)+ring(0,0,r*.65,ivory)+ring(0,0,r*.49,c)+ring(0,0,r*.19,ivory);
}
function medallion(){
 let body=ring(50,62,45,black)+ring(50,62,41,ivory)+ring(50,62,38,green);
 for(let i=0;i<16;i++)body+='<path transform="rotate('+i*22.5+' 50 62)" d="M48 40 L46 27 L54 27 L52 40Z" fill="'+ivory+'"/>';
 return body+ring(50,62,22,ivory)+ring(50,62,18,red)+ring(50,62,11,ivory)+ring(50,62,7,red);
}
function bamboo(c,len,w){
 return '<g transform="scale('+w/18+' '+len/46+')">'+shape('M-7 -19 Q-11 -24 -2 -23 H3 Q11 -24 7 -17 L6 -5 Q11 0 6 5 L7 17 Q11 24 2 23 H-3 Q-11 24 -7 17 L-6 5 Q-11 0 -6 -5Z',c)+shape('M-3 -17 H0 V-5 H-3Z M-3 4 H0 V17 H-3Z','#fffbd4')+'</g>';
}
function bird(){
 return shape('M36 68 Q21 84 10 114 Q34 104 43 84 L35 118 Q54 104 57 76Z',green)+
 shape('M52 17 C64 -2 83 14 77 29 L70 43 Q91 92 43 87 Q16 82 24 66 Q29 52 52 41Z',blue)+
 shape('M50 30 Q56 36 69 33 Q81 59 63 75 L42 72 Q52 54 50 30',ivory)+
 shape('M19 87 Q21 48 52 47 Q66 63 19 87',green)+shape('M22 86 L51 55 L34 80',ivory)+
 shape('M75 18 L94 27 L75 29 M50 18 Q32 12 43 4 L61 9 M55 87 L63 101 L79 102 L60 106 L48 88',red)+
 ring(67,20,5,ivory)+ring(67,20,3,black)+shape('M57 37 L71 36 L73 52 L59 48Z',red);
}
function face(t){
 if(t<9)return (t<3?shape(numerals[t],black):'<g transform="scale(1.25 .95)">'+ink('一二三四五六七八九'[t],40,55,62,black,3)+'</g>')+
 '<g transform="scale(1.15 .95)">'+ink('萬',43.4,119,66,red,2.4)+'</g>';
 if(t===9)return medallion();
 if(t===18)return bird();
 if(t===33)return '<rect x="14" y="11" width="72" height="102" rx="5" fill="none" stroke="'+blue+'" stroke-width="7"/><rect x="23" y="20" width="54" height="84" fill="none" stroke="'+blue+'" stroke-width="3" stroke-dasharray="10 3"/>';
 if(t>=27)return '<g transform="scale(1 1.12)">'+ink('東南西北中發'[t-27],50,85,88,t===31?red:t===32?green:black,3)+'</g>';
 const n=t%9+1;
 let pts=layouts[n-1];
 if(t>=18&&n===2)pts=[[31,62],[69,62]];
 if(t>=18&&n===3)pts=[[50,33],[27,91],[73,91]];
 if(t>=18&&n===7)pts=[[50,23],[19,62],[50,62],[81,62],[19,101],[50,101],[81,101]];
 if(t>=18&&n===8)return [[24,31,0],[41,31,30],[59,31,-30],[76,31,0],[24,93,0],[41,93,-30],[59,93,30],[76,93,0]].map(([x,y,a])=>g(x,y,'<g transform="rotate('+a+')">'+bamboo(blue,49,13)+'</g>')).join('');
 return pts.map(([x,y],i)=>{
  let c=t<18?[null,'gg','brg','bbbb','bbrbb','ggrrrr','gggrrrr','bbbbbbbb','gggrrrbbb'][n-1][i]:[null,'gg','rgg','gggg','ggrgg','gggggg','rgggggg',null,'ggrggrggr'][n-1][i];
  c={r:red,g:green,b:blue}[c];
  return g(x,y,t<18?dot(c,n):bamboo(c,n===2?83:n<=4?50:34,n<=4?22:17));
 }).join('');
}
for(let t=0;t<34;t++){
 const data='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 124">'+face(t)+'</svg>';
 fs.writeFileSync(path.join(dir,t+'.svg'),data);
}

/* 136-tile basic Mahjong, no flowers, seven pairs supported, simplified scoring. */
(function(root) {
  const shuffle=a=>root.CardGame.shuffle(a);
  const sort=a=>a.sort((x,y)=>x-y);
  function isWin(tiles,melds=0) {
    if(tiles.length!==14-melds*3) return false;
    const c=Array(34).fill(0); tiles.forEach(t=>c[t]++);
    if(!melds && c.filter(n=>n===2).length===7) return true;
    function groups() {
      let i=c.findIndex(x=>x); if(i<0) return true;
      if(c[i]>=3) { c[i]-=3; if(groups()) {c[i]+=3; return true;} c[i]+=3; }
      if(i<27 && i%9<7 && c[i+1] && c[i+2]) { c[i]--;c[i+1]--;c[i+2]--; if(groups()) {c[i]++;c[i+1]++;c[i+2]++;return true;} c[i]++;c[i+1]++;c[i+2]++; }
      return false;
    }
    for(let i=0;i<34;i++) if(c[i]>=2) { c[i]-=2; const ok=groups(); c[i]+=2; if(ok) return true; }
    return false;
  }
  function chiChoices(hand,t) {
    if(t>=27) return []; const out=[];
    for(let start=t-2;start<=t;start++) {
      if(start<0 || start>=27 || Math.floor(start/9)!==Math.floor(t/9) || start%9>6) continue;
      const seq=[start,start+1,start+2], other=seq.filter(x=>x!==t);
      if(other.every(x=>hand.includes(x))) out.push(seq);
    } return out;
  }
  class Mahjong {
    constructor(level=1,names=['我','小晴','阿杰','老周'],dealer=Math.floor(Math.random()*4),suited=false) {
      this.level=level;this.names=names;
      if(!Number.isInteger(dealer)||dealer<0||dealer>3)throw new RangeError('invalid dealer');
      this.dealer=dealer;
      this.wall=[]; for(let t=0;t<(suited?27:34);t++) for(let n=0;n<4;n++) this.wall.push(t); shuffle(this.wall);
      this.hands=Array.from({length:4},()=>sort(this.wall.splice(0,13))); this.melds=[[],[],[],[]]; this.discards=[[],[],[],[]];
      this.turn=dealer; this.phase='draw'; this.done=false;
      this.message=(dealer===0?'你':names[dealer])+'坐庄，先出牌';
      if(suited){this.drawn=this.wall.pop();this.hands[dealer].push(this.drawn);sort(this.hands[dealer]);}
      else this.draw();
    }
    wind(p){return '东南西北'[(p-this.dealer+4)%4];}
    nextDealer(){
      if(!this.done||this.winner==null||this.winner===this.dealer)return this.dealer;
      return (this.dealer+1)%4;
    }
    cue(p,type,t,voice){ if(this.onSound)this.onSound(p,type,t,voice); }
    draw() { if(!this.wall.length) {this.done=true;this.phase='done';this.message='牌墙摸完，本局流局';this.cue(0,'draw');return;}
      this.hands[this.turn].push(this.wall.pop()); sort(this.hands[this.turn]); this.phase='discard';
      if(this.turn!==0 && isWin(this.hands[this.turn],this.melds[this.turn].length)) this.win(this.turn,true);
    }
    win(p,self) { this.cue(p,self?'zimo':'hu');this.done=true; this.phase='done'; this.winner=p; this.message=(p===0?'恭喜你':this.names[p])+(self?'自摸胡牌':'胡牌')+'！'; this.scores=[0,0,0,0]; if(self){this.scores.fill(-1);this.scores[p]=3;}else {this.scores[p]=3;this.scores[this.lastFrom]=-3;} }
    canWin(p,t){return isWin(t===undefined?this.hands[p]:this.hands[p].concat(t),this.melds[p].length);}
    canMeld(p,t){return true;}
    nextPlayer(p){return (p+1)%4;}
    discard(p,t) {
      if(this.done||this.phase!=='discard'||this.turn!==p) return false;
      const i=this.hands[p].indexOf(t); if(i<0) return false; this.hands[p].splice(i,1); this.discards[p].push(t);
      this.cue(p,'discard',t);this.lastTile=t; this.lastFrom=p; this.message=(p===0?'你':this.names[p])+'打出一张牌';
      const claims=[];
      for(let d=1;d<4;d++) { const q=(p+d)%4, h=this.hands[q], amount=h.filter(x=>x===t).length;
        if(this.canWin(q,t)) claims.push({p:q,type:'hu',priority:0,d});
        if(!this.canMeld(q,t))continue;
        if(amount>=3&&this.wall.length) claims.push({p:q,type:'gang',priority:1,d});
        if(amount>=2) claims.push({p:q,type:'peng',priority:1,d});
        if(d===1&&!this.variant) chiChoices(h,t).forEach(seq=>claims.push({p:q,type:'chi',seq,priority:2,d}));
      }
      claims.sort((a,b)=>a.priority-b.priority||a.d-b.d); this.claims=claims; this.phase='claims'; this.advanceClaims(); return true;
    }
    advanceClaims() {
      while(this.claims.length) {
        const c=this.claims[0];
        if(c.p===0) { this.phase='claim'; return; }
        if(this.level>=3&&c.type!=='hu'){
          const opts=[];
          while(this.claims.length&&this.claims[0].p===c.p)opts.push(this.claims.shift());
          const choice=root.MahjongStrategy.claim(this.hands[c.p],this.view(c.p),this.lastTile,opts);
          if(choice){this.applyClaim(choice);return;}
          continue;
        }
        this.claims.shift();
        if(c.type==='hu'||c.type==='gang'||this.wantClaim(c)) {this.applyClaim(c);return;}
      }
      this.turn=this.nextPlayer(this.lastFrom); this.phase='draw'; this.draw();
    }
    wantClaim(c){
      if(this.level!==2)return Math.random()<(c.type==='peng'?[.25,.55]:[.12,.25])[this.level];
      const h=this.hands[c.p], t=this.lastTile;
      const count=x=>h.filter(v=>v===x).length;
      if(c.type==='peng')return count(t)===2&&(t>=27||!chiChoices(h,t).length);
      return c.seq.filter(x=>x!==t).every(x=>count(x)!==2);
    }
    view(p,level=this.level){
      return root.MahjongStrategy.observe(this.hands[p],this.discards,this.melds,p,this.wall.length,level);
    }
    advise(p,selected,more=false){
      return root.MahjongStrategy.advice(this.hands[p],this.view(p,4),selected,more);
    }
    chooseDiscard(p){
      if(this.level>=3)return root.MahjongStrategy.advice(this.hands[p],this.view(p)).best.t;
      const h=this.hands[p];
      if(this.level===0&&Math.random()<.64)return h[Math.floor(Math.random()*h.length)];
      // Only public tiles and this player's own hand count towards outs.
      const seen=Array(34).fill(0);
      if(this.level===2){
        for(const t of h)seen[t]++;
        for(const pile of this.discards)for(const t of pile)seen[t]++;
        for(const list of this.melds)for(const m of list)for(const t of m.tiles)seen[t]++;
      }
      let best=h[0],score=Infinity;
      for(const t of new Set(h)){
        const count=h.filter(x=>x===t).length;
        let value=(count-1)*5;
        if(t<27)for(const d of [-2,-1,1,2])if(Math.floor((t+d)/9)===Math.floor(t/9)&&h.includes(t+d))value+=Math.abs(d)===1?2:1;
        if(this.level===2){
          const remainder=h.slice();remainder.splice(remainder.indexOf(t),1);
          let outs=0;
          for(let i=0;i<34;i++)if(seen[i]<4&&isWin(remainder.concat(i),this.melds[p].length))outs+=4-seen[i];
          value-=outs*30;
          if(t<27&&chiChoices(remainder,t).length)value+=5;
          if(count===1)value-=(seen[t]-1)*.8;
          if(t<27&&t%9>0&&t%9<8)value+=.45;
        }
        if(value<score){score=value;best=t;}
      }
      return best;
    }
    options() { if(this.phase!=='claim') return []; const other=this.claims.find(c=>c.p!==0); return this.claims.filter(c=>c.p===0&&(!other||c.priority<other.priority||(c.priority===other.priority&&c.d<other.d))); }
    respond(index) {
      if(this.phase!=='claim') return;
      const opts=this.options(); if(index===-1) {const skipped=new Set(opts);this.claims=this.claims.filter(c=>!skipped.has(c));this.advanceClaims();return;}
      const c=opts[index]; if(c) this.applyClaim(c);
    }
    applyClaim(c) {
      if(c.type==='hu') { this.win(c.p,false); return; }
      const t=this.lastTile, hand=this.hands[c.p], used=c.type==='chi'?c.seq.filter(x=>x!==t):Array(c.type==='gang'?3:2).fill(t);
      for(const x of used) { const i=hand.indexOf(x); if(i<0) throw Error('Invalid meld'); hand.splice(i,1); }
      this.cue(c.p,c.type,undefined,c.type==='gang'?'minggang':c.type);this.discards[this.lastFrom].pop(); this.melds[c.p].push({type:c.type,tiles:c.type==='chi'?c.seq.slice():[t,...used]});
      this.turn=c.p; this.phase='discard'; this.message=(c.p===0?'你':this.names[c.p])+(c.type==='chi'?'吃':c.type==='peng'?'碰':'杠')+'牌';
      if(c.type==='gang') this.draw();
    }
    selfWin() { if(this.turn===0&&this.phase==='discard'&&isWin(this.hands[0],this.melds[0].length)) {this.win(0,true);return true;} return false; }
    selfGangs(p) {
      if(this.turn!==p||this.phase!=='discard'||!this.wall.length) return [];
      const h=this.hands[p], out=[]; for(let t=0;t<34;t++) if(h.filter(x=>x===t).length===4) out.push({type:'concealed',t});
      this.melds[p].forEach((m,i)=>{if(m.type==='peng'&&h.includes(m.tiles[0]))out.push({type:'added',t:m.tiles[0],i});}); return out;
    }
    selfGang(p,g) {
      if(!this.selfGangs(p).some(x=>x.type===g.type&&x.t===g.t)) return false;
      const h=this.hands[p]; if(g.type==='concealed') {for(let i=0;i<4;i++)h.splice(h.indexOf(g.t),1);this.melds[p].push({type:'gang',tiles:Array(4).fill(g.t)});}
      else {h.splice(h.indexOf(g.t),1);const m=this.melds[p][g.i];m.type='gang';m.tiles.push(g.t);}
      this.cue(p,'gang',undefined,g.type==='concealed'?'angang':'bugang');this.message=(p===0?'你':this.names[p])+(g.type==='concealed'?'暗杠':'补杠');this.draw();return true;
    }
    auto() {
      if(this.done||this.turn===0||this.phase!=='discard') return;
      const opts=this.selfGangs(this.turn);
      const gang=opts.length&&this.level>=3?
        root.MahjongStrategy.selfGang(this.hands[this.turn],this.view(this.turn),opts):opts[0]; if(gang){this.selfGang(this.turn,gang);return;}
      this.discard(this.turn,this.chooseDiscard(this.turn));
    }
  }
  root.MahjongGame={Mahjong,isWin,chiChoices};
})(typeof globalThis!=='undefined'?globalThis:this);

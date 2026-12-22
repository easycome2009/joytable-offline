/* Offline Dou Dizhu rules. Ranks 3..15, 16/17 are jokers. */
(function (root) {
  function shuffle(a) { for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
  function classify(cards) {
    if (!cards.length) return null;
    const count={}; cards.forEach(c=>count[c.r]=(count[c.r]||0)+1);
    const rs=Object.keys(count).map(Number).sort((a,b)=>a-b), n=cards.length;
    const same=k=>rs.every(r=>count[r]===k);
    const run=a=>a.length>0 && a[a.length-1]<15 && a.every((r,i)=>i===0||r===a[i-1]+1);
    if(n===2 && count[16] && count[17]) return {type:'rocket',rank:17,n};
    if(rs.length===1) return {type:['','single','pair','triple','bomb'][n],rank:rs[0],n};
    if(n===4 && rs.length===2 && rs.some(r=>count[r]===3)) return {type:'three1',rank:rs.find(r=>count[r]===3),n};
    if(n===5 && rs.length===2 && rs.some(r=>count[r]===3) && rs.some(r=>count[r]===2)) return {type:'three2',rank:rs.find(r=>count[r]===3),n};
    if(n>=5 && same(1) && run(rs)) return {type:'straight',rank:rs[rs.length-1],n};
    if(n>=6 && same(2) && run(rs)) return {type:'pairs',rank:rs[rs.length-1],n};
    for (let len=Math.floor(n/3);len>=2;len--) {
      if (![len*3,len*4,len*5].includes(n)) continue;
      for(let start=3;start+len-1<=14;start++) {
        const seq=Array.from({length:len},(_,i)=>start+i);
        if(!seq.every(r=>count[r]>=3)) continue;
        const rem=rs.map(r=>count[r]-(seq.includes(r)?3:0)).filter(x=>x>0);
        if(n===len*3 && rem.length===0) return {type:'plane',rank:start+len-1,n};
        if(n===len*4 && rem.reduce((a,b)=>a+b,0)===len && rem.every(x=>x<=2)) return {type:'plane1',rank:start+len-1,n};
        if(n===len*5 && rem.length===len && rem.every(x=>x===2)) return {type:'plane2',rank:start+len-1,n};
      }
    }
    const four=rs.find(r=>count[r]===4);
    if(four && n===6) return {type:'four2',rank:four,n};
    if(four && n===8 && rs.filter(r=>r!==four).length===2 && rs.filter(r=>r!==four).every(r=>count[r]===2)) return {type:'four22',rank:four,n};
    return null;
  }
  function beats(a,b) { if(!a) return false; if(!b) return true; if(a.type==='rocket') return b.type!=='rocket'; if(b.type==='rocket') return false; if(a.type==='bomb' && b.type!=='bomb') return true; return a.type===b.type && a.n===b.n && a.rank>b.rank; }
  // Build each legal shape directly. Enumerating every subset of 20 cards
  // would stall the UI when planning follow-up moves on older tablets.
  function candidates(hand, target) {
    if(target && target.type==='rocket')return [];
    const groups=Array.from({length:18},()=>[]), out=[], seen=new Set();
    for(const c of hand)groups[c.r].push(c);
    const keys=groups.map((g,r)=>r).filter(r=>groups[r].length);
    function emit(cards){
      const rule=classify(cards);
      if(!rule||!beats(rule,target))return;
      const id=cards.map(c=>String.fromCharCode(c.r+64)).join('');
      if(seen.has(id))return;
      seen.add(id);out.push({cards,rule});
    }
    function withWings(start,end,size,copies,units){
      const length=(end-start+1)*size+copies*units;
      if(length>hand.length || (target && target.n!==length))return;
      const need=Array(18).fill(0);
      for(let r=start;r<=end;r++)need[r]=size;
      function add(i,left){
        if(!left){
          const cards=[];
          for(const r of keys)for(let j=0;j<need[r];j++)cards.push(groups[r][j]);
          emit(cards);return;
        }
        for(;i<keys.length;i++){
          const r=keys[i],room=groups[r].length-need[r];
          if(room<copies)continue;
          // Two singles can share a rank, two pairs must be distinct.
          const max=copies===1?Math.min(left,room,2):1;
          for(let k=1;k<=max;k++){
            need[r]+=k*copies;add(i+1,left-k);need[r]-=k*copies;
          }
        }
      }
      add(0,units);
    }
    if(groups[16].length&&groups[17].length)emit([groups[16][0],groups[17][0]]);
    for(const r of keys){
      const n=groups[r].length;
      for(let k=1;k<=n;k++)if(!target||k===target.n||k===4)emit(groups[r].slice(0,k));
      for(let k=3;k<=n;k++)for(let w=1;w<=2;w++)withWings(r,r,k,w,k-2);
      for(let k=1;k<=Math.min(n,3);k++){
        for(let e=r+1;e<=14&&groups[e].length>=k;e++){
          const len=e-r+1;
          if(len<[0,5,3,2][k])continue;
          withWings(r,e,k,0,0);
          if(k===3)for(let w=1;w<=2;w++)withWings(r,e,k,w,len);
        }
      }
    }
    out.sort((a,b)=> {
      const ab=(a.rule.type==='bomb'||a.rule.type==='rocket')?1:0, bb=(b.rule.type==='bomb'||b.rule.type==='rocket')?1:0;
      return ab-bb || (target ? 0 : b.cards.length-a.cards.length) || a.rule.rank-b.rule.rank;
    });
    return out;
  }
  class Landlord {
    constructor(level=1) {
      this.level=level; this.played=[]; this.history=[]; this.singleCeiling=[17,17,17];
      const deck=[]; for(let r=3;r<=15;r++) for(let s=0;s<4;s++) deck.push({r,s,id:r+'-'+s});
      deck.push({r:16,s:0,id:'16-0'},{r:17,s:0,id:'17-0'}); shuffle(deck);
      this.hands=[deck.slice(0,17),deck.slice(17,34),deck.slice(34,51)]; this.bottom=deck.slice(51);
      this.landlord=null; this.bidStart=Math.floor(Math.random()*3); this.bidTurn=this.bidStart; this.highBid=0; this.highBidder=null; this.bidCount=0; this.phase='bid';
      this.hands.forEach(h=>h.sort((a,b)=>a.r-b.r||a.s-b.s));
      this.turn=null; this.last=null; this.lastPlayer=null; this.passes=0; this.done=false; this.messages=['','','']; this.multiplier=1;
    }
    bid(p,value) {
      if(this.phase!=='bid'||this.bidTurn!==p||![0,1,2,3].includes(value)||(value!==0&&value<=this.highBid)) return false;
      this.messages[p]=value?('叫 '+value+' 分'):'不叫'; this.bidCount++;
      if(value){this.highBid=value;this.highBidder=p;}
      if(value===3||this.bidCount===3) {
        if(this.highBidder===null){this.phase='redeal';return true;}
        this.landlord=this.highBidder;this.hands[this.landlord].push(...this.bottom);this.hands[this.landlord].sort((a,b)=>a.r-b.r||a.s-b.s);this.turn=this.landlord;this.phase='play';
      } else this.bidTurn=(p+1)%3;
      return true;
    }
    autoBid(p) {
      const h=this.hands[p];
      if(this.level>=3){
        const bid=root.CardStrategy.bid(h);
        return this.bid(p,bid>this.highBid?bid:0);
      }
      const strength=h.reduce((n,c)=>n+(c.r>=16?3:c.r===15?1:c.r===14?.5:0),0); const groups={};h.forEach(c=>groups[c.r]=(groups[c.r]||0)+1);
      const confidence=this.level===2?strength+Object.values(groups).filter(n=>n===4).length*2+(groups[16]&&groups[17]?2:0):strength;
      const bid=this.level===0?Math.floor(Math.random()*3):confidence>=6?3:confidence>=3?2:confidence>=1.5?1:0; this.bid(p,bid>this.highBid?bid:0);}
    play(player,cards) {
      if(this.done || this.turn!==player) return '还没轮到你';
      if(cards.some(c=>!this.hands[player].some(h=>h.id===c.id)) || new Set(cards.map(c=>c.id)).size!==cards.length) return '手牌无效';
      const rule=classify(cards); if(!rule || !rule.type) return '不是有效牌型';
      if(!beats(rule,this.last)) return '牌型不符或压不过上家';
      if(rule.type==='bomb'||rule.type==='rocket') this.multiplier*=2;
      const ids=new Set(cards.map(c=>c.id)); this.hands[player]=this.hands[player].filter(c=>!ids.has(c.id));
      this.history.push({rule,cards:cards.slice()}); this.played.push(...cards); this.last=rule; this.lastCards=cards; this.lastPlayer=player; this.passes=0; this.messages[player]='出牌';
      if(!this.hands[player].length) { this.done=true; this.winner=player; const base=this.highBid*this.multiplier; const landlordWon=player===this.landlord;this.scores=this.hands.map((_,i)=>(i===this.landlord?2:-1)*base*(landlordWon?1:-1)); return null; }
      this.turn=(player+1)%3; return null;
    }
    pass(player) {
      if(this.done || this.turn!==player || !this.last) return '本轮必须出牌';
      if(this.last.type==='single'&&this.hands[player].length===1)
        this.singleCeiling[player]=Math.min(this.singleCeiling[player],this.last.rank);
      this.history.push(null);
      this.messages[player]='不出'; this.passes++;
      if(this.passes===2) { this.last=null; this.lastCards=[]; this.lastPlayer=null; this.passes=0; }
      this.turn=(player+1)%3; return null;
    }
    strategyState(player) {
      // Both the hint engine and the automated players see the same public facts.
      return {
        hand:this.hands[player],sizes:this.hands.map(h=>h.length),player,
        landlord:this.landlord,target:this.last,owner:this.lastPlayer,
        bottom:this.bottom,played:this.played,history:this.history,singleCeiling:this.singleCeiling,level:this.level
      };
    }
    auto(player) {
      const state=this.strategyState(player);
      const move=this.level>=3?root.CardStrategy.choose(state):root.CardStrategy.cooperate(state);
      if(move!==undefined)return move?this.play(player,move):this.pass(player);
      if(this.last && this.lastPlayer!==null && player!==this.landlord && this.lastPlayer!==this.landlord) return this.pass(player);
      const h=this.hands[player],options=candidates(h,this.last);
      if(!options.length)return this.pass(player);
      if(options[0].cards.length===h.length)return this.play(player,options[0].cards);
      if(this.level===0){
        // Beginners lead short groups and tend to spend high cards early.
        const choices=options.filter(o=>o.rule.n<4);
        if(choices.length)return this.play(player,choices[Math.floor(Math.random()*choices.length)].cards);
      }
      if(this.level===2){
        const count={};for(const c of h)count[c.r]=(count[c.r]||0)+1;
        const next=(player+1)%3,danger=(player===this.landlord||next===this.landlord)&&this.hands[next].length===1;
        let best=-Infinity,pick=options[0];
        for(const o of options){
          const used={};for(const c of o.cards)used[c.r]=(used[c.r]||0)+1;
          let value=o.rule.n*6-o.rule.rank*.45;
          if(o.rule.type==='bomb'||o.rule.type==='rocket')value-=danger?4:38;
          for(const r of Object.keys(used)){
            if(used[r]<count[r])value-=count[r]===4?32:5;
            if(+r>=15)value-=2;
          }
          if(danger&&o.rule.type==='single')value+=o.rule.rank-32;
          if(o.cards.length===h.length)value+=1000;
          if(value>best){best=value;pick=o;}
        }
        return this.play(player,pick.cards);
      }
      return this.play(player,options[0].cards);
    }
  }
  root.CardGame={Landlord,classify,beats,candidates,shuffle};
})(typeof globalThis!=='undefined'?globalThis:this);

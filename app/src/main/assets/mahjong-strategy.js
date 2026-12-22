/* Public-information Mahjong evaluator. Distances: -1 won, 0 ready. */
(function(root){
  'use strict';
  const hist=tiles=>{
    const c=Array(34).fill(0);
    for(const t of tiles)c[t]++;
    return c;
  };
  // Summarize a suit by complete sets, a possible head, and the maximum
  // remaining partial sets. All four suits reuse a bounded shape cache.
  const cache=new Map();
  function shapes(c,start,n){
    const end=start+n;
    let key=n===7?1:0, i=end;
    for(let j=end-1;j>=start;j--){
      key=key*5+c[j];if(c[j])i=j;
    }
    if(i===end)return [{m:0,h:0,t:0}];
    if(n===7)key+=2000000;
    if(cache.has(key))return cache.get(key);
    const best=Array(10).fill(-1);
    function extend(m,h,t){
      for(const v of shapes(c,start,n)){
        const head=h+v.h,sets=m+v.m;
        if(head>1||sets>4)continue;
        const k=2*sets+head;
        best[k]=Math.max(best[k],v.t+t);
      }
    }
    c[i]--;extend(0,0,0);
    if(c[i]){
      c[i]--;extend(0,1,0);extend(0,0,1);
      if(c[i]){c[i]--;extend(1,0,0);c[i]++;}
      c[i]++;
    }
    if(n===9){
      for(let j=i+1;j<end&&j<=i+2;j++)if(c[j]){
        c[j]--;extend(0,0,1);c[j]++;
      }
      if(i+2<end&&c[i+1]&&c[i+2]){
        c[i+1]--;c[i+2]--;extend(1,0,0);c[i+1]++;c[i+2]++;
      }
    }
    c[i]++;
    const out=[];
    for(let k=0;k<10;k++)if(best[k]>=0)out.push({m:k>>1,h:k%2,t:best[k]});
    if(cache.size>=16000)cache.clear();
    cache.set(key,out);return out;
  }
  function distance(c,open,ban=-1){
    let best=8;
    if(!open){
      let pairs=0,kinds=0;
      for(let i=0;i<34;i++){if(Math.floor(i/9)===ban)continue;const x=c[i];if(x)kinds++;if(x>=2)pairs+=ban>=0?Math.floor(x/2):1;}
      best=6-pairs+(ban>=0?0:Math.max(0,7-kinds));
    }
    const suits=[shapes(c,0,9),shapes(c,9,9),shapes(c,18,9),shapes(c,27,7)];
    if(ban>=0)suits[ban]=[{m:0,h:0,t:0}];
    function join(i,m,h,t){
      if(i===4){best=Math.min(best,8-2*m-h-Math.min(4-m,t));return;}
      for(const v of suits[i])if(v.h+h<=1&&v.m+m<=4)
        join(i+1,m+v.m,h+v.h,t+v.t);
    }
    join(0,open,0,0);
    return best;
  }
  function observe(hand,discards,melds,player,wallSize,level,table){
    const live=hist(hand).map(n=>4-n);
    for(const pile of discards)for(const t of pile)live[t]--;
    for(const group of melds)for(const m of group)for(const t of m.tiles)live[t]--;
    if(table)for(const t of table.exposed)live[t]--;
    const danger=Array(34).fill(0),hits=Array(34).fill(0);
    // A flow winner keeps the same wait. Count a repeated win by the same
    // seat only once, but keep separate seats for a possible multi-win.
    if(table&&table.flow)for(const e of table.events){
      if(e.p!==player&&table.wins[e.p])hits[e.tile]|=1<<e.p;
    }
    if(level>=3)for(let p=0;p<4;p++)if(p!==player){
      if(table&&table.absent(p))continue;
      const river=discards[p],open=melds[p].length;
      const locked=table&&table.wins[p];
      const pressure=locked?1:Math.min(1,open*.24+river.length*.022+Math.max(0,32-wallSize)*.017);
      const suits=melds[p].map(m=>Math.floor(m.tiles[0]/9)).filter(k=>k<3);
      const focus=suits.length>=2&&suits.every(k=>k===suits[0])?suits[0]:-1;
      const recent=river.slice(-3);
      for(let t=0;t<34;t++){
        // Earlier discards reduce the estimate, but do not make a tile safe.
        if(table&&Math.floor(t/9)===table.bans[p])continue;
        let risk=live[t]>=2?1:live[t]*.28;
        // With four melds exposed only a single matching tile can win.
        if(open===4)risk=live[t];
        if(t<27&&open<4){
          for(let j=Math.max(t-t%9,t-2);j<=Math.min(t,t-t%9+6);j++){
            let chance=1;
            for(let k=j;k<j+3;k++)if(k!==t)chance*=live[k]/4;
            risk+=chance;
          }
        }
        if(focus>=0&&Math.floor(t/9)===focus)risk*=1.32;
        if(river.includes(t))risk*=.48;
        if(recent.includes(t))risk*=.55;
        if(locked){
          // Winning ranks are confirmed; ranks discarded since locking
          // could not have won on the forced draw.
          if(hits[t]&(1<<p))risk=12;
          else if(table.lockedDiscards&&table.lockedDiscards[p].includes(t))risk=0;
        }
        danger[t]+=risk*pressure*(level===4?1:.55);
      }
    }
    return {live,danger,hits,level,wallSize,open:melds[player].length};
  }
  function evaluate(c,open,view,d=distance(c,open,view.ban)){
    const draws=[];
    let outs=0;
    for(let i=0;i<34;i++)if(view.live[i]>0&&Math.floor(i/9)!==view.ban){
      c[i]++;const better=distance(c,open,view.ban)<d;c[i]--;
      if(better){draws.push(i);outs+=view.live[i];}
    }
    // A dead wait must lose to a shape that can still improve.
    const value=-d*110+outs*(d===0?4:1)+draws.length*.35-(outs?0:145);
    return {d,draws,outs,value};
  }
  function riskOf(t,view){
    const mask=view.hits?view.hits[t]:0;
    let loss=0;
    for(let bits=mask;bits;bits&=bits-1)loss++;
    return {risk:view.danger[t],loss,mask};
  }
  function rank(hand,open,view){
    const c=hist(hand),choices=[];
    const forced=hand.some(t=>Math.floor(t/9)===view.ban);
    let loss=Infinity;
    for(let t=0;t<34;t++)if(c[t]&&(!forced||Math.floor(t/9)===view.ban)){
      c[t]--;const d=distance(c,open,view.ban);c[t]++;
      const danger=riskOf(t,view);
      loss=Math.min(loss,danger.loss);choices.push({t,d,...danger});
    }
    const safe=choices.filter(m=>m.loss===loss);
    const best=Math.min(...safe.map(m=>m.d));
    const results=[];
    // Count actual drawing opportunities. Late in an unlikely hand, allow
    // a safer retreat by one step rather than forcing a risky advance.
    const fold=view.level===4&&best>0&&view.wallSize<=best*4;
    const pressure=Math.max(0,1-view.wallSize/24);
    for(let d=best;d<=best+1;d++){
      for(const option of safe)if(option.d===d){
        const t=option.t;
        c[t]--;
        const item=evaluate(c,open,view,d);
        // Keep flexible middle tiles and useful pairs as tiebreakers.
        const links=t>=27?0:Math.min(t%9,8-t%9)+1;
        Object.assign(item,option);
        if(fold)item.value+=95*(d-best);
        const weight=fold?24:d===0?.8+pressure*2:1.8+pressure*6;
        item.value-=item.risk*weight+links*.16+view.live[t]*.11+c[t]*.45+item.loss*2000;
        results.push(item);
        c[t]++;
      }
      if(!fold&&results.some(x=>x.outs))break;
    }
    results.sort((a,b)=>b.value-a.value);
    return results;
  }
  // For each improving draw, choose the best subsequent discard. Weight by
  // copies not seen, subtracting the simulated draw exactly once.
  function followUp(hand,open,view,results){
    const d=results[0].d;
    if(results.length<2||d<1||d>(view.level===4?2:1)||view.wallSize<=d*4)return;
    const c=hist(hand),threshold=results[0].value-9;
    for(const m of results.slice(0,view.level===4?4:2)){
      if(m.value<threshold||m.d!==d)continue;
      c[m.t]--;
      let sum=0;
      for(const tile of m.draws){
        c[tile]++;view.live[tile]--;
        let max=0;
        const clearing=view.ban>=0&&c.some((n,i)=>n&&Math.floor(i/9)===view.ban);
        for(let drop=0;drop<34;drop++)if(c[drop]&&(!clearing||Math.floor(drop/9)===view.ban)&&
            !(view.hits&&view.hits[drop])){
          c[drop]--;
          if(distance(c,open,view.ban)===d-1){
            const ready=evaluate(c,open,view,d-1);
            max=Math.max(max,ready.outs);
          }
          c[drop]++;
        }
        view.live[tile]++;c[tile]--;
        sum+=max*view.live[tile];
      }
      c[m.t]++;
      m.nextOuts=sum/Math.max(1,m.outs);
      m.value+=m.nextOuts*(d===1?1.6:.52);
    }
    results.sort((a,b)=>b.value-a.value);
  }
  function advice(hand,view,selected,more=false){
    const results=rank(hand,view.open,view);
    if(view.level>=3)followUp(hand,view.open,view,results);
    let picked=results.find(x=>x.t===selected);
    if(!picked&&hand.includes(selected)){
      const c=hist(hand);c[selected]--;
      picked=Object.assign({t:selected},riskOf(selected,view),evaluate(c,view.open,view));
    }
    const best=results[0];
    const choices=results.filter(m=>m===best||m.outs&&m.d===best.d).slice(0,3);
    if(more&&choices.length<3){
      const c=hist(hand),extra=[];
      const forced=hand.some(t=>Math.floor(t/9)===view.ban);
      for(const t of new Set(hand)){
        if(choices.some(m=>m.t===t)||forced&&Math.floor(t/9)!==view.ban)continue;
        const danger=riskOf(t,view);
        if(danger.loss>best.loss)continue;
        c[t]--;const option=evaluate(c,view.open,view);c[t]++;
        if(!option.outs||option.d>best.d+1)continue;
        extra.push({t,...option,...danger,value:option.value-danger.risk*4});
      }
      extra.sort((a,b)=>b.value-a.value);
      choices.push(...extra.slice(0,3-choices.length));
    }
    return {best,picked:picked||best,live:view.live,choices,hits:view.hits};
  }
  function remove(hand,tiles){
    const rest=hand.slice();
    for(const x of tiles)rest.splice(rest.indexOf(x),1);
    return rest;
  }
  function claim(hand,view,t,choices){
    const stay=evaluate(hist(hand),view.open,view);
    let best=stay.value+1,pick=null;
    for(const m of choices){
      const used=m.seq?m.seq.filter(x=>x!==t):Array(m.type==='gang'?3:2).fill(t);
      const rest=remove(hand,used);
      // t is still in the river here and used tiles were already in hand.
      const after=m.type==='gang'?evaluate(hist(rest),view.open+1,view):
        rank(rest,view.open+1,view)[0];
      if(stay.d===0&&stay.outs&&(after.d>0||after.outs<stay.outs))continue;
      if(after.loss)continue;
      const value=after.value+(m.type==='gang'?5:0);
      // No free points for claims in this ruleset. Avoid spending the
      // last few draws on a sideways claim that still cannot reach ready.
      if(view.wallSize<5&&stay.d>0&&value<0&&m.type!=='gang')continue;
      if(value>best){best=value;pick=m;}
    }
    return pick;
  }
  function selfGang(hand,view,options){
    const stay=rank(hand,view.open,view)[0];
    let pick=null,score=stay.value;
    for(const g of options){
      const concealed=g.type==='concealed';
      const h=remove(hand,Array(concealed?4:1).fill(g.t));
      const after=evaluate(hist(h),view.open+Number(concealed),view);
      if(stay.d===0&&stay.outs>0&&(after.d>0||after.outs<stay.outs))continue;
      if(after.value+3>=score){pick=g;score=after.value+3;}
    }
    return pick;
  }
  // Sichuan setup is evaluated before any other seat's exchange is visible.
  // Value retained sets/pairs, then the number of tiles still to clear.
  function missingSuit(hand){
    const c=hist(hand),live=c.map((n,t)=>t<27?4-n:0);
    let pick=0,score=-Infinity;
    for(let ban=0;ban<3;ban++){
      const size=hand.filter(t=>Math.floor(t/9)===ban).length;
      if(!size)return ban;
      const shape=evaluate(c,0,{live,ban});
      const v=-shape.d*50-size*13+shape.outs*.35;
      if(v>score){score=v;pick=ban;}
    }
    return pick;
  }
  function exchangeThree(hand){
    const c=hist(hand),seen=new Set();
    let pick,score=-Infinity;
    for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++)for(let k=j+1;k<hand.length;k++){
      const a=hand[i],b=hand[j],d=hand[k],s=Math.floor(a/9);
      if(Math.floor(b/9)!==s||Math.floor(d/9)!==s)continue;
      const key=a*729+b*27+d;
      if(seen.has(key))continue;
      seen.add(key);
      c[a]--;c[b]--;c[d]--;
      let shortest=9,links=0;
      for(let start=0;start<27;start+=9){
        let size=0;
        for(let t=start;t<start+9;t++)if(c[t]){
          size+=c[t];
          if(c[t]>=2)links+=3;
          if(t<start+8&&c[t+1])links+=2;
          if(t<start+7&&c[t+2])links++;
        }
        shortest=Math.min(shortest,size);
      }
      const v=-distance(c,0)*32-shortest*10+links;
      c[a]++;c[b]++;c[d]++;
      if(v>score){score=v;pick=[i,j,k];}
    }
    return pick;
  }
  root.MahjongStrategy={observe,advice,claim,selfGang,missingSuit,exchangeThree,distance:(tiles,open=0)=>distance(hist(tiles),open)};
})(typeof globalThis!=='undefined'?globalThis:this);

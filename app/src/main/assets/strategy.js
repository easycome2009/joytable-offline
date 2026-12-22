/* Offline Dou Dizhu. The caller supplies only the acting hand and public facts. */
(function(root){
  'use strict';
  const {classify,beats,candidates}=root.CardGame;
  const weights=Array.from({length:18},(_,i)=>Math.pow(5,i-3));
  function counts(cards){
    const a=Array(18).fill(0);
    for(const c of cards)a[c.r]++;
    return a;
  }
  function bomb(rule){return rule.type==='bomb'||rule.type==='rocket';}
  function control(rule){
    if(bomb(rule))return 9;
    if(rule.type==='single')return Math.max(0,rule.rank-12)*1.6;
    return Math.max(0,rule.rank-10)*1.5;
  }

  // A partition of a hand always has one group containing its lowest rank.
  // Memoize by base-5 multiplicities, so suits and order never duplicate work.
  function planner(hand,moves){
    const left=counts(hand),byRank=Array.from({length:18},()=>[]),memo=new Map([[0,0]]);
    const whole=hand.reduce((n,c)=>n+weights[c.r],0);
    for(const m of moves){
      const a=counts(m.cards);
      m.used=[];m.key=0;
      for(let r=3;r<=17;r++)if(a[r]){
        m.used.push([r,a[r]]);m.key+=weights[r]*a[r];byRank[r].push(m);
      }
      const rule=m.rule;
      // Small loose cards cost more leads. Top cards can regain the initiative.
      m.cost=20-control(rule)+(rule.type==='single'&&rule.rank<11?4:0);
    }
    let probes=0;
    function apply(m,sign){
      for(const [r,n] of m.used)left[r]+=n*sign;
    }
    function solve(key){
      if(memo.has(key))return memo.get(key);
      let low=3;
      while(!left[low])low++;
      let best=Infinity;
      for(const m of byRank[low]){
        if(++probes>90000)break;
        let legal=true;
        for(const [r,n] of m.used)if(left[r]<n){legal=false;break;}
        if(!legal)continue;
        apply(m,-1);
        best=Math.min(best,m.cost+solve(key-m.key));
        apply(m,1);
        if(best<=20)break;
      }
      // Rare, extremely dense hands have many possible airplane wings.
      if(!isFinite(best))best=left.reduce((cost,n)=>cost+(n?20:0),0);
      memo.set(key,best);return best;
    }
    return m=>{
      if(!m)return solve(whole);
      apply(m,-1);const value=solve(whole-m.key);apply(m,1);
      return value;
    };
  }

  function bid(hand){
    const c=counts(hand), cost=planner(hand,candidates(hand,null))();
    const strength=c[17]*3+c[16]*2+c[15]*1.35+c[14]*.55+
      (c[17]&&c[16]?2:0)+c.filter(n=>n===4).length*3+(155-cost)/22;
    return strength>=7?3:strength>=4.9?2:strength>=3?1:0;
  }

  function publicPool(s){
    const known=new Set(s.hand.concat(s.played).map(c=>c.id));
    const pool=[];
    for(let r=3;r<=17;r++)for(let suit=0;suit<(r>=16?1:4);suit++){
      const id=r+'-'+suit;
      if(!known.has(id))pool.push({r,id});
    }
    return pool;
  }
  // Read declines from the public turn log. A player may pass deliberately,
  // especially on a partner. Only a pass on a possible finish is strong evidence.
  function passClues(s){
    const clues=Array.from({length:3},()=>[null,[],[]]);
    const h=s.history||[],sizes=s.sizes.slice();
    for(let i=h.length-1;i>=0;i--){
      const seat=(s.landlord+i)%3;
      if(h[i]){sizes[seat]+=h[i].rule.n;continue;}
      const j=h[i-1]?i-1:i-2;
      if(!h[j])continue;
      const r=h[j].rule,owner=(s.landlord+j)%3;
      if(r.type!=='single'&&r.type!=='pair')continue;
      if(sizes[seat]<r.n)continue;
      const finish=sizes[seat]===r.n;
      if(!finish&&((seat===s.landlord)===(owner===s.landlord)))continue;
      const list=clues[seat][r.n];
      if(list.length<3)list.push({rank:r.rank,weight:finish ? .06 : sizes[seat]<=5 ? .58 : .84});
    }
    for(let p=0;p<3;p++)if(s.singleCeiling&&s.singleCeiling[p]<17&&!clues[p][1].length)
      clues[p][1].push({rank:s.singleCeiling[p],weight:.06});
    return clues;
  }
  function discount(clues,seat,k,rank){
    let factor=1;
    for(const c of clues[seat][k])if(rank>c.rank)factor*=c.weight;
    return Math.max(.035,factor);
  }
  // Count unseen cards once. Fixed bottom cards cannot be assigned to a farmer.
  function readTable(s,pool=publicPool(s)){
    const fixed=new Set(s.bottom.map(c=>c.id));
    const known=counts(pool.filter(c=>fixed.has(c.id)));
    const available=counts(pool.filter(c=>!fixed.has(c.id)));
    const fixedCount=known.reduce((a,b)=>a+b,0),total=pool.length-fixedCount;
    const clues=passClues(s),enemies=[];
    for(let seat=0;seat<3;seat++)
      if((seat===s.landlord)!==(s.player===s.landlord))enemies.push(seat);
    function chance(n,k,take){
      if(k<=0)return 1;
      if(n<k||take<k)return 0;
      let p=0;
      for(let i=k;i<=Math.min(n,take);i++){
        let v=1;
        for(let j=0;j<i;j++)v*=(n-j)/(j+1)*(take-j)/(total-j);
        for(let j=i;j<n;j++)v*=(total-take-j+i)/(total-j);
        p+=v;
      }
      return Math.max(0,Math.min(1,p));
    }
    function held(seat,r,k){
      const lord=seat===s.landlord,take=s.sizes[seat]-(lord?fixedCount:0);
      const p=chance(available[r],k-(lord?known[r]:0),take);
      if(k>2||p===0||p===1)return p;
      const w=discount(clues,seat,k,r);
      return p*w/(1-p+p*w);
    }
    // Both jokers must fit in the SAME hand. Draw without replacement.
    function rocket(seat){
      const lord=seat===s.landlord;
      let take=s.sizes[seat]-(lord?fixedCount:0),n=total,p=1;
      for(const r of [16,17]){
        if(lord&&known[r])continue;
        if(!available[r]||take<=0)return 0;
        p*=take--/n--;
      }
      return p;
    }
    const powers=[];
    for(const seat of enemies){
      if(rocket(seat)>0)powers.push({seat,rank:17});
      for(let r=3;r<=15;r++)if(held(seat,r,4)>0)powers.push({seat,rank:r});
    }
    return {pool,available,known,clues,enemies,held,rocket,powers};
  }
  // Estimate ordinary replies separately from bombs; zero means no possible
  // higher core. Ignoring wings is conservative for proving control.
  function counterRisk(s,read){
    const {held,rocket,enemies}=read,risks=new Map();
    return (rule,ordinaryOnly=false)=>{
      const id=rule.type+','+rule.n+','+rule.rank+','+ordinaryOnly;
      if(risks.has(id))return risks.get(id);
      if(rule.type==='rocket')return 0;
      let safe=1,possible=false;
      for(const seat of enemies){
        let odds=1;
        if(!ordinaryOnly){
          odds-=rocket(seat);
          for(let r=3;r<=15;r++)if(rule.type!=='bomb'||r>rule.rank)odds*=1-held(seat,r,4);
        }
        if(rule.type!=='bomb'&&s.sizes[seat]>=rule.n){
          const k=rule.type==='single'||rule.type==='straight'?1:
            rule.type==='pair'||rule.type==='pairs'?2:rule.type.startsWith('four')?4:3;
          const len=rule.type==='straight'?rule.n:rule.type==='pairs'?rule.n/2:
            rule.type.startsWith('plane')?rule.n/({plane:3,plane1:4,plane2:5}[rule.type]):1;
          const max=len>1?14:k===1?17:15;
          for(let r=rule.rank+1;r<=max;r++){
            let p=1;
            for(let j=0;j<len;j++)p*=held(seat,r-j,k);
            if(p>0)possible=true;
            odds*=1-p;
          }
        }
        safe*=odds;
      }
      // Preserve the distinction between a tiny risk and a proved zero.
      const value=Math.max(possible?Number.EPSILON:0,1-safe);
      risks.set(id,value);return value;
    };
  }
  // Before yielding to a teammate or trusting a model, check whether the
  // next opponent could finish on this single/pair. A passed single is a
  // clue, not a guarantee. Only publicly known cards can rule out a reply.
  function blockFinish(s,read){
    const {player,landlord,target,sizes,hand,owner}=s,next=(player+1)%3;
    if(!target||(next===landlord)===(player===landlord))return;
    const n=sizes[next];
    if(!((n===1&&target.type==='single')||(n===2&&target.type==='pair')))return;
    const fixedCount=read.known.reduce((a,b)=>a+b,0);
    let ceiling=17;
    while(ceiling>target.rank&&!read.held(next,ceiling,n))ceiling--;
    if(ceiling<=target.rank)return owner!==landlord&&player!==landlord?null:undefined;
    const replies=candidates(hand,target),normal=replies.filter(m=>!bomb(m.rule));
    const mine=counts(hand);
    const intact=m=>mine[m.rule.rank]!==4&&!(m.rule.rank>=16&&mine[16]&&mine[17]);
    const safe=normal.filter(m=>m.rule.rank>=ceiling);
    if(safe.length)return (safe.find(intact)||safe[0]).cards;
    const power=replies.find(m=>bomb(m.rule));
    // When the last cards are exposed, don't knowingly lose by saving a bomb.
    if(power&&next===landlord&&fixedCount===n)return power.cards;
    // Don't split an intact bomb to make a reply that can still lose.
    const best=normal.filter(intact).pop();
    if(best)return best.cards;
    return power?power.cards:null;
  }
  // undefined delegates to the ordinary policy; null means pass.
  function cooperate(s,read=readTable(s)){
    const {hand,player,landlord,owner,target,sizes}=s;
    const whole=classify(hand);
    if(whole&&beats(whole,target))return hand;
    // Lock the lead with a rocket when the remaining cards go out together.
    if(hand.some(c=>c.r===16)&&hand.some(c=>c.r===17)&&classify(hand.filter(c=>c.r<16))
       &&(!target||target.type!=='rocket'))return hand.filter(c=>c.r>=16);
    const block=blockFinish(s,read);
    if(block!==undefined)return block;
    if(player===landlord)return;
    const mate=3-player-landlord, next=(player+1)%3;
    // When the landlord has already passed, passing gives our partner the
    // next lead. This applies even when the partner has several cards left.
    if(target&&owner===mate&&next===mate)return null;
    if(target&&owner===mate&&sizes[mate]<=2){
      // Do not break the partner's chance to finish when the landlord cannot
      // go out in a single reply. A reply of another shape is only a bomb.
      const lordCanFinish=sizes[landlord]===target.n||sizes[landlord]===4||sizes[landlord]===2;
      if(!lordCanFinish)return null;
      if(!counterRisk(s,read)(target))return null;
    }
    if(!target&&sizes[mate]===2&&next===mate&&s.history){
      // A previous pair is public evidence, not proof, that a pair feed may
      // help. Only split a pair or triple and never break a four-card bomb.
      let last=null;
      for(let i=s.history.length-1;i>=0;i--){
        if((landlord+i)%3===mate&&s.history[i]){last=s.history[i];break;}
      }
      const possiblePairs=read.available.filter(n=>n>=2).length;
      const guaranteed=possiblePairs===1&&read.available.reduce((a,b)=>a+b,0)===2;
      if(guaranteed||(last&&last.rule.type==='pair')){
        const mine=counts(hand);
        const pairs=candidates(hand,null).filter(m=>m.rule.type==='pair'&&mine[m.rule.rank]<4&&
          read.available.some((n,r)=>r>m.rule.rank&&n>=2&&discount(read.clues,mate,2,r)>.1));
        if(pairs.length)return pairs.sort((a,b)=>a.rule.rank-b.rule.rank)[0].cards;
      }
    }
    if(sizes[mate]!==1)return;
    const pool=read.pool;
    // A pass while down to one suggests an upper bound. Bottom cards that
    // haven't appeared yet belong to the landlord, never to the other farmer.
    const possible=read.available.map((n,r)=>n*discount(read.clues,mate,1,r));
    const total=possible.reduce((a,b)=>a+b,0);
    const chance=r=>possible.slice(r+1).reduce((a,b)=>a+b,0)/(total||1);
    const low=hand.reduce((a,b)=>a.r<=b.r?a:b);
    const high=hand.reduce((a,b)=>a.r>=b.r?a:b);
    const direct=next===mate;
    const canSend=chance(low.r)>.08;
    if(!target){
      const noBomb=!read.powers.length;
      // Secure the last two tricks if the opponent has no possible counter.
      if(noBomb&&!pool.some(c=>c.r>high.r)&&classify(hand.filter(c=>c!==high)))return [high];
      if(sizes[landlord]===1&&(!direct||chance(low.r)<.5)){
        // Lead through the landlord only when public cards prove a safe gap.
        const bridge=hand.filter(c=>!read.available.some((n,r)=>n&&r<=c.r)&&
          !read.available.some((_,r)=>r>c.r&&read.held(landlord,r,1)>0));
        if(bridge.length)return [bridge.sort((a,b)=>a.r-b.r)[0]];
        // Never lead a small single through a landlord who can go out first.
        const groups=candidates(hand,null).filter(m=>m.rule.type!=='single');
        return groups.length?groups[0].cards:[high];
      }
      if(!canSend)return;
      // Even a pair or straight can be worth splitting to lead the lowest rank.
      return [low];
    }
    if(owner===mate){
      // Let the partner keep the lead unless the last landlord card is a threat.
      if(sizes[landlord]>1||target.type!=='single')return null;
      if(high.r>target.rank)return [high];
      return;
    }
    if(target.type==='single'&&direct){
      // If the teammate can take a low lead, don't cap it with a high card.
      if(chance(target.rank)>=.48||(!canSend&&chance(target.rank)>0))return null;
    }
    if(!canSend||(!direct&&sizes[landlord]===1))return;
    const options=candidates(hand,target);
    if(!options.length)return null;
    // Use a controlling reply, retaining a low single for the following trick.
    // The teammate may already have passed; don't assume they can beat it.
    const risk=counterRisk(s,read);
    let choice=null, best=-Infinity;
    for(const m of options){
      const rest=hand.filter(c=>!m.cards.includes(c));
      const send=chance(Math.min(...rest.map(c=>c.r)));
      if(!send&&!classify(rest))continue;
      const score=send*25-56*risk(m.rule)-m.rule.rank*.55-
        (bomb(m.rule)?9:0)+(classify(rest)?30:0);
      if(score>best){choice=m.cards;best=score;}
    }
    if(choice)return choice;
  }
  // Numeric positions match ddz/model.h CardType, not its MoveType enum.
  const types=['pass','single','pair','triple','three1','three2','straight','pairs',
    'plane','plane1','plane2','four2','four22','bomb','rocket'];
  const symbols='3456789TJQKA2BR';
  const ranks=cards=>cards.map(c=>symbols[c.r-3]).join('');
  function token(m){
    if(!m)return '-';
    return String.fromCharCode(65+types.indexOf(m.rule.type),65+m.rule.rank-3)+ranks(m.cards);
  }
  function packet(s,legal){
    return [s.player,s.landlord,ranks(s.hand),ranks(s.bottom),s.history.length,
            ...s.history.map(token),...legal.map(token)].join(' ');
  }
  function neural(s,legal){
    if(!root.NativeGame||!root.NativeGame.policyMove||!s.history)return -1;
    try {
      const i=root.NativeGame.policyMove(packet(s,legal));
      return Number.isInteger(i)&&i>=0&&i<legal.length?i:-1;
    } catch(_){return -1;}
  }
  // A protected bait must force either a pass or a smaller bomb. If they
  // pass, cash our own control; if they bomb, overcall. Either leaves one play.
  function protectedBait(s,read,options,risk){
    if(s.target||!read.powers.length||s.hand.length<5)return;
    if(read.powers.some(b=>s.sizes[b.seat]===(b.rank===17?2:4)))return;
    const top=Math.max(...read.powers.map(b=>b.rank));
    const guards=options.filter(m=>bomb(m.rule)&&m.rule.rank>top);
    if(!guards.length)return;
    for(const m of options){
      if(m.rule.n<2||bomb(m.rule)||m.splitPower||risk(m.rule,true)>0)continue;
      for(const guard of guards){
        if(m.cards.some(c=>guard.cards.includes(c)))continue;
        const rest=s.hand.filter(c=>!m.cards.includes(c)&&!guard.cards.includes(c));
        if(classify(rest))return m;
      }
    }
  }

  // If the last unplayed bottom cards account for all of the landlord's
  // hand, the complement of those public cards is exactly our partner's.
  // A partner going next can also cash any single above a proved lower bound.
  function partnerExit(s,read,options,risk){
    const {player:p,landlord:lord,sizes,target,owner}=s;
    if(p===lord)return;
    const mate=3-p-lord,direct=(p+1)%3===mate;
    if(sizes[mate]>5||target&&owner===mate)return;
    const free=read.pool.filter(c=>!s.bottom.some(b=>b.id===c.id));
    if(!free.length)return;
    let finish;
    if(sizes[mate]===free.length)finish=classify(free);
    else if(sizes[mate]===1)finish=classify([free[0]]);
    if(!finish)return;
    // Passing here lets the next farmer win on the landlord's current play.
    if(target&&direct&&beats(finish,target))return options.find(o=>!o.cards);
    const feeds=options.filter(o=>o.cards&&beats(finish,o.rule)&&(direct||risk(o.rule)===0));
    return feeds.sort((a,b)=>a.rule.rank-b.rule.rank)[0];
  }

  function rankMoves(s,all,moves,read,risk){
    const {hand,player:p,landlord:lord,owner,target,sizes}=s;
    const plan=planner(hand,all),mine=counts(hand);
    const next=(p+1)%3,after=(p+2)%3,partner=p===lord?-1:3-lord-p;
    const covering=target&&owner===partner;
    const danger=p===lord?Math.min(sizes[next],sizes[after]):sizes[lord];
    const canFeed=next===partner&&sizes[next]===2&&read.available.some(n=>n>=2);
    const options=[];
    if(target){
      let score=-plan()-12;
      if(covering)score+=24+(sizes[partner]<=2?18:0);
      if(!covering&&sizes[owner]<=2)score-=65;
      options.push({cards:null,score});
    }
    for(const m of moves){
      const r=m.rule,rest=plan(m),power=bomb(r);
      let splitPower=false;
      let score=-rest-r.rank*.72+(r.n>2?3:0);
      // Preserve control cards and avoid breaking triples and bombs for wings.
      if(power)score-=danger<=2?4:22;
      for(const [rank,n] of m.used){
        if(n<mine[rank])score-=mine[rank]===4?32:mine[rank]===3?6:2;
        if(rank>=15&&rank!==r.rank)score-=n*(rank===15?13:20);
        if(n<mine[rank]&&mine[rank]===4)splitPower=true;
        if(rank>=16&&mine[16]&&mine[17]&&r.type!=='rocket'){score-=25;splitPower=true;}
      }
      if(covering){
        score-=owner===next?34:12;
        if(next===lord&&sizes[lord]===target.n&&target.n<=2)
          score+=r.rank*2.6-13;
      }
      let pairChance=0;
      if(!target&&canFeed&&r.type==='pair'&&mine[r.rank]<4){
        for(let k=r.rank+1;k<=15;k++)pairChance+=read.held(partner,k,2);
      }
      const pairFeed=pairChance>.025;
      if(pairFeed)score+=Math.min(1,pairChance*10)*(45-2*r.rank);
      if(!target&&p!==lord&&next===lord&&r.n<=2)score+=r.rank*1.25;
      if(danger<=2){
        const exposed=(next!==partner&&sizes[next]===r.n)||(after!==partner&&sizes[after]===r.n);
        if(exposed&&r.n<=2&&!power){
          const higher=read.enemies.some(seat=>sizes[seat]===r.n&&
            read.available.some((_,k)=>k>r.rank&&read.held(seat,k,r.n)>0));
          score+=higher?(target?0:-35)+r.rank*1.9-25:18;
        }
      }
      // Cash an unbeatable lead if the rest goes out together.
      if(rest<=24){
        if(!m.remainder){
          const removed=new Set(m.cards.map(c=>c.id));
          m.remainder=classify(hand.filter(c=>!removed.has(c.id)));
        }
        if(m.remainder){
          score+=12;
          if(power)score+=40;
        }
      }
      if(risk){
        const beat=risk(r);
        // Lead loose cards before cashing long combinations. When close to
        // going out or blocking a short hand, secure the lead instead.
        if(m.remainder){
          score+=45*(1-beat)-12*risk(m.remainder);
          if(beat<0.06)score+=55;
        }else if(!covering){
          const urgent=danger<=4||rest<=48;
          score+=(1-beat)*(urgent?23:5);
          if(!target&&danger>4&&rest>45){
            if(r.n<=2)score+=7;
            if(r.n>=5)score-=5;
          }
          if(target&&danger<=5&&sizes[owner]<=5)score+=8;
          if(!target&&p!==lord&&next===lord&&r.n<=2&&r.rank<10)score-=13;
        }
        if(power&&!m.remainder&&danger>4)score-=6;
      }
      options.push({cards:m.cards,rule:r,score,splitPower,remainder:m.remainder,pairFeed});
    }
    options.sort((a,b)=>b.score-a.score);
    return options;
  }
  // The model, tactics and search rank the same moves for the AI and hints.
  function recommend(s){
    const {hand,target,player:p,landlord:lord,sizes,owner}=s;
    if(target&&target.type==='rocket')return [];
    const all=candidates(hand,null),moves=target?all.filter(m=>beats(m.rule,target)):all;
    if(!moves.length)return [];
    const read=readTable(s),risk=counterRisk(s,read);
    const options=rankMoves(s,all,moves,read,risk);
    const promote=(m,reason)=>{
      if(reason)m.reason=reason;
      return [m,...options.filter(o=>o!==m)];
    };
    const finish=options.find(m=>m.cards&&m.cards.length===hand.length);
    if(finish)return promote(finish,'直接出完');
    const support=cooperate(s,read);
    const legal=target?moves.concat(null):moves;
    const pick=support===undefined?neural(s,legal):-1;
    const secure=options.find(m=>m.remainder&&risk(m.rule)===0);
    if(secure)return promote(secure,'控牌收尾');
    const mate=p===lord?-1:3-lord-p,next=(p+1)%3;
    const exit=partnerExit(s,read,options,risk);
    if(exit)return promote(exit,exit.cards?'送队友收尾':'让队友接');
    if(target&&owner===mate&&next===mate)
      return promote(options.find(m=>!m.cards),'让队友');
    const bait=protectedBait(s,read,options,risk);
    if(bait)return promote(bait,'诱炸留后手');
    let preferred;
    if(support!==undefined){
      const key=cards=>cards?cards.map(c=>c.r).sort((a,b)=>a-b).join(','):'pass';
      const moveKey=key(support);
      preferred=options.find(m=>key(m.cards)===moveKey);
      if(!support&&owner===mate)preferred.reason='让队友';
      else if(!support&&sizes[mate]===1&&next===mate)preferred.reason='让队友接';
      else if(!target&&support&&sizes[mate]===support.length&&
        read.available.some((n,r)=>r>preferred.rule.rank&&n>=support.length))preferred.reason='尝试送牌';
      else if(target&&support&&next!==mate&&sizes[next]===target.n&&target.n<=2)
        preferred.reason=target.n===1?'防报单':'防对子';
    }else if(pick>=0){
      const model=options.find(o=>o.cards===(legal[pick]?legal[pick].cards:null));
      // Let the trained policy decide close calls while retaining obvious
      // tactical penalties, for example exposing a single to the next seat.
      model.score+=s.level===4?26:38;
      options.sort((a,b)=>b.score-a.score);
    }
    if(preferred)options.sort((a,b)=>Number(b===preferred)-Number(a===preferred));
    const total=sizes[0]+sizes[1]+sizes[2];
    if(options.length>1&&total<=(s.level===4?15:10)&&hand.length+read.pool.length===total){
      const best=endgame(s,read,options);
      if(best!==options[0])return promote(best,'残局推演');
    }
    const first=options[0];
    if(!first.reason&&first.pairFeed)first.reason='尝试送牌';
    return options;
  }
  function choose(s){
    const options=recommend(s);
    return options.length?options[0].cards:null;
  }

  // One plan per turn, independent of the opponent difficulty. A hint never
  // executes a move. Every legal rank combination remains reachable.
  function hints(state){
    const s={...state,level:4},options=recommend(s);
    if(!options.length)return [];
    const first=options[0];
    const result=[first],others=[],seen=new Set();
    // Show different lead shapes before minor variations in kickers.
    // For replies, vary the main rank before changing just the wings.
    const family=m=>m.rule.type+(s.target?':'+m.rule.rank:'');
    if(first.cards)seen.add(family(first));
    for(const m of options){
      if(m===first||!m.cards)continue;
      const group=family(m);
      if(!seen.has(group)&&!m.splitPower&&!bomb(m.rule)){
        seen.add(group);result.push(m);
      }else others.push(m);
    }
    others.sort((a,b)=>Number(a.splitPower)-Number(b.splitPower)||
      Number(bomb(a.rule))-Number(bomb(b.rule))||b.score-a.score);
    return result.concat(others);
  }

  // Late game: try plausible distributions of the unseen cards. The landlord
  // must hold any exposed bottom cards that haven't been played yet.
  function endgame(s,read,options){
    const {pool,clues}=read;
    const {player:p,landlord:lord,hand,sizes,owner,target}=s;
    const a=(p+1)%3,b=(p+2)%3;
    const bottom=new Set(s.bottom.map(c=>c.id));
    const fixed=pool.filter(c=>bottom.has(c.id)),free=pool.filter(c=>!bottom.has(c.id));
    const need=sizes[a]-(a===lord?fixed.length:0);
    if(need<0||need>free.length||pool.length!==sizes[a]+sizes[b])return options[0];
    const splits=[];
    function enumerate(i,left,mask){
      if(left===0){splits.push(mask);return;}
      for(;i<=free.length-left;i++)enumerate(i+1,left-1,mask|(1<<i));
    }
    enumerate(0,need,0);
    // Deterministic sampling, independent of the shuffle and of hidden suits.
    let seed=137;
    for(let i=splits.length-1;i>0;i--){
      seed=seed*16807%2147483647;
      const j=seed%(i+1);[splits[i],splits[j]]=[splits[j],splits[i]];
    }
    // Compare complete deals only. Weight each public pass once, using the
    // highest single and pair in the sampled hand. Never discard a legal deal.
    const wins=options.map(()=>0),budget={left:s.level===4?30000:10000};
    let samples=0,mass=0;
    const solved=new Map();
    for(const mask of splits.slice(0,s.level===4?48:16)){
      const h=[[],[],[]];h[p]=hand;
      for(let i=0;i<free.length;i++)h[mask&(1<<i)?a:b].push(free[i]);
      if(lord!==p)h[lord].push(...fixed);
      const key=h[a].map(c=>c.r).sort((x,y)=>x-y).join(',');
      let result=solved.get(key);
      if(!result){
        let weight=1;
        for(const seat of [a,b]){
          const stock=counts(h[seat]);
          for(const k of [1,2]){
            let rank=17;
            while(rank>=3&&stock[rank]<k)rank--;
            weight*=discount(clues,seat,k,rank);
          }
        }
        const evaluate=solver(h,lord,budget);
        const results=[];
        for(const m of options){
          const landlordWins=evaluate(p,owner,target,m);
          if(budget.left<0)break;
          results.push(landlordWins===(p===lord)?1:0);
        }
        if(budget.left<0)break; // do not favor the first moves on partial searches
        result={weight,results};solved.set(key,result);
      }
      for(let i=0;i<options.length;i++)wins[i]+=result.results[i]*result.weight;
      samples++;mass+=result.weight;
    }
    let best=0;
    const complete=samples===splits.length;
    if(complete||samples>=5){
      for(let i=1;i<wins.length;i++)if(wins[i]>wins[best]+1e-9)best=i;
      // Ignore tiny differences in bounded samples, particularly on feeds.
      if(!complete&&wins[best]-wins[0]<mass*.10)best=0;
    }
    return options[best];
  }

  // Solve one small deal as a team game. A pass returns initiative to the
  // owner after both other seats have passed. A farmer's win wins for both.
  function solver(h,lord,budget){
    const memo=new Map(),legal=new Map();
    const offset=[0,h[0].length,h[0].length+h[1].length];
    const handMasks=h.map((cards,i)=>((1<<cards.length)-1)<<offset[i]);
    const full=handMasks[0]|handMasks[1]|handMasks[2];
    const bits=new Map();
    h.forEach((cards,p)=>cards.forEach((c,i)=>bits.set(c.id,1<<(offset[p]+i))));
    const maskFor=cards=>cards.reduce((n,c)=>n|bits.get(c.id),0);
    // A move legal in a subset is also legal in the original hand. Assign
    // each rank to the first remaining suits instead of reclassifying subsets.
    const byRank=h.map(cards=>{
      const stock=Array(18).fill(0);
      for(const c of cards)stock[c.r]|=bits.get(c.id);
      return stock;
    });
    const shapes=h.map(cards=>candidates(cards,null).map(m=>({
      rule:m.rule,ranks:m.cards.map(c=>c.r)
    })).sort((x,y)=>y.rule.n-x.rule.n));
    function search(state,p,owner,target){
      if(--budget.left<0)return false;
      if(p===owner){target=null;owner=-1;}
      const key=state+'|'+p+'|'+(target?owner+target.type+','+target.rank+','+target.n:'');
      if(memo.has(key))return memo.get(key);
      const held=state&handMasks[p],side=p===lord,next=(p+1)%3;
      let list=legal.get(held);
      if(!list){
        list=[];
        for(const shape of shapes[p]){
          let used=0;
          for(const rank of shape.ranks){
            const available=held&byRank[p][rank]&~used;
            if(!available){used=0;break;}
            used|=available&-available;
          }
          if(used)list.push({bits:used,rule:shape.rule});
        }
        legal.set(held,list);
      }
      let win=!side;
      for(const m of list){
        if(!beats(m.rule,target))continue;
        if(m.bits===held||search(state^m.bits,next,p,m.rule)===side){win=side;break;}
        if(budget.left<0)return false;
      }
      if(win!==side&&target)win=search(state,next,owner,target);
      memo.set(key,win);
      return win;
    }
    return (p,owner,target,m)=>m.cards?
      search(full^maskFor(m.cards),(p+1)%3,p,m.rule):
      search(full,(p+1)%3,owner,target);
  }
  root.CardStrategy={bid,choose,cooperate,hints,packet};
})(typeof globalThis!=='undefined'?globalThis:this);

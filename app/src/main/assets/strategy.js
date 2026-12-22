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
  // Probability of being beaten in the same shape. The opponent's sample
  // comes from the unseen pool; known unplayed bottom cards stay with the lord.
  function counterRisk(s,pool){
    const fixed=new Set(s.bottom.map(c=>c.id));
    const known=counts(pool.filter(c=>fixed.has(c.id)));
    const available=counts(pool.filter(c=>!fixed.has(c.id)));
    const fixedCount=known.reduce((a,b)=>a+b,0),total=pool.length-fixedCount;
    const risks=new Map();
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
      return p;
    }
    return rule=>{
      const id=rule.type+','+rule.n+','+rule.rank;
      if(risks.has(id))return risks.get(id);
      if(rule.type==='rocket')return 0;
      let safe=1;
      for(let seat=0;seat<3;seat++){
        if((seat===s.landlord)===(s.player===s.landlord))continue;
        const isLord=seat===s.landlord;
        const held=(r,k)=>chance(available[r],k-(isLord?known[r]:0),s.sizes[seat]-(isLord?fixedCount:0));
        let odds=s.sizes[seat]<2?1:1-held(16,1)*held(17,1);
        for(let r=3;r<=15;r++)if(rule.type!=='bomb'||r>rule.rank)odds*=1-held(r,4);
        if(rule.type!=='bomb'&&s.sizes[seat]>=rule.n){
          const k=rule.type==='single'||rule.type==='straight'?1:
            rule.type==='pair'||rule.type==='pairs'?2:rule.type.startsWith('four')?4:3;
          const len=rule.type==='straight'?rule.n:rule.type==='pairs'?rule.n/2:
            rule.type.startsWith('plane')?rule.n/({plane:3,plane1:4,plane2:5}[rule.type]):1;
          const max=len>1?14:k===1?17:15;
          for(let r=rule.rank+1;r<=max;r++){
            let p=1;
            for(let j=0;j<len;j++)p*=held(r-j,k);
            odds*=1-p;
          }
        }
        safe*=odds;
      }
      risks.set(id,1-safe);return 1-safe;
    };
  }
  // Before yielding to a teammate or trusting a model, check whether the
  // next opponent could finish on this single/pair. A passed single is a
  // clue, not a guarantee. Only publicly known cards can rule out a reply.
  function blockFinish(s){
    const {player,landlord,target,sizes,hand,owner}=s,next=(player+1)%3;
    if(!target||(next===landlord)===(player===landlord))return;
    const n=sizes[next];
    if(!((n===1&&target.type==='single')||(n===2&&target.type==='pair')))return;
    const pool=publicPool(s);
    const fixed=pool.filter(c=>s.bottom.some(b=>b.id===c.id));
    const stock=counts(pool);
    // A known remaining bottom card also fixes the only possible pair rank.
    if(next===landlord&&fixed.length){
      for(let r=3;r<=17;r++)if(fixed.some(c=>c.r!==r))stock[r]=0;
    }
    let ceiling=17;
    while(ceiling>target.rank&&stock[ceiling]<n)ceiling--;
    if(ceiling<=target.rank)return owner!==landlord&&player!==landlord?null:undefined;
    const replies=candidates(hand,target),normal=replies.filter(m=>!bomb(m.rule));
    const mine=counts(hand);
    const intact=m=>mine[m.rule.rank]!==4&&!(m.rule.rank>=16&&mine[16]&&mine[17]);
    const safe=normal.filter(m=>m.rule.rank>=ceiling);
    if(safe.length)return (safe.find(intact)||safe[0]).cards;
    const power=replies.find(m=>bomb(m.rule));
    // When the last cards are exposed, don't knowingly lose by saving a bomb.
    if(power&&next===landlord&&fixed.length===n)return power.cards;
    // Don't split an intact bomb to make a reply that can still lose.
    const best=normal.filter(intact).pop();
    if(best)return best.cards;
    return power?power.cards:null;
  }
  // undefined delegates to the ordinary policy; null means pass.
  function cooperate(s){
    const {hand,player,landlord,owner,target,sizes}=s;
    const whole=classify(hand);
    if(whole&&beats(whole,target))return hand;
    // Lock the lead with a rocket when the remaining cards go out together.
    if(hand.some(c=>c.r===16)&&hand.some(c=>c.r===17)&&classify(hand.filter(c=>c.r<16))
       &&(!target||target.type!=='rocket'))return hand.filter(c=>c.r>=16);
    const block=blockFinish(s);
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
      if(!candidates(publicPool(s),target).length)return null;
    }
    if(!target&&sizes[mate]===2&&next===mate&&s.history){
      // A previous pair is public evidence, not proof, that a pair feed may
      // help. Only split a pair or triple and never break a four-card bomb.
      let last=null;
      for(let i=s.history.length-1;i>=0;i--){
        if((landlord+i)%3===mate&&s.history[i]){last=s.history[i];break;}
      }
      if(last&&last.rule.type==='pair'){
        const mine=counts(hand),available=counts(publicPool(s).filter(c=>!s.bottom.some(b=>b.id===c.id)));
        const pairs=candidates(hand,null).filter(m=>m.rule.type==='pair'&&mine[m.rule.rank]<4&&
          available.some((n,r)=>r>m.rule.rank&&n>=2));
        if(pairs.length)return pairs.sort((a,b)=>a.rule.rank-b.rule.rank)[0].cards;
      }
    }
    if(sizes[mate]!==1)return;
    const pool=publicPool(s);
    const exposed=new Set(s.bottom.map(c=>c.id));
    const bound=s.singleCeiling?s.singleCeiling[mate]:17;
    // A pass while down to one suggests an upper bound. Bottom cards that
    // haven't appeared yet belong to the landlord, never to the other farmer.
    const possible=pool.filter(c=>!exposed.has(c.id)&&c.r<=bound);
    const chance=r=>possible.filter(c=>c.r>r).length/Math.max(1,possible.length);
    const low=hand.reduce((a,b)=>a.r<=b.r?a:b);
    const high=hand.reduce((a,b)=>a.r>=b.r?a:b);
    const direct=next===mate;
    const canSend=chance(low.r)>0;
    if(!target){
      const stock=counts(pool);
      const noBomb=!(stock[16]&&stock[17])&&!stock.includes(4);
      // Secure the last two tricks if the opponent has no possible counter.
      if(noBomb&&!pool.some(c=>c.r>high.r)&&classify(hand.filter(c=>c!==high)))return [high];
      if(sizes[landlord]===1&&(!direct||chance(low.r)<.5)){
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
    const risk=counterRisk(s,pool);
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
  function choose(s){
    const support=cooperate(s);
    if(support!==undefined)return support;
    const {hand,target,sizes}=s;
    if(target&&target.type==='rocket')return null;
    const all=candidates(hand,null), moves=target?all.filter(m=>beats(m.rule,target)):all;
    if(!moves.length)return null;
    const legal=target?moves.concat(null):moves;
    const pick=neural(s,legal);
    if(pick>=0){
      const selected=legal[pick];
      if(s.level!==4||sizes[0]+sizes[1]+sizes[2]>13||legal.length===1)
        return selected?selected.cards:null;
      // Peak breaks equal endgame results in favor of the network decision.
      const ranked=[selected,...legal.filter((_,i)=>i!==pick)].map(m=>m||{cards:null});
      return endgame(s,publicPool(s),ranked);
    }
    const options=rankMoves(s,all,moves);
    return bestMove(s,options);
  }

  function rankMoves(s,all,moves){
    const {hand,player:p,landlord:lord,owner,target,sizes}=s;
    const plan=planner(hand,all), mine=counts(hand),pool=publicPool(s),unseen=counts(pool);
    const next=(p+1)%3,after=(p+2)%3,partner=p===lord?-1:3-lord-p;
    const covering=target&&owner===partner;
    const danger=p===lord?Math.min(sizes[next],sizes[after]):sizes[lord];
    const canFeed=next===partner&&sizes[next]===2;
    const risk=s.level===4?counterRisk(s,pool):null;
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
      if(!target&&canFeed&&r.n===sizes[next])score+=36-1.6*r.rank;
      if(!target&&p!==lord&&next===lord&&r.n<=2)score+=r.rank*1.25;
      if(danger<=2){
        const exposed=(next!==partner&&sizes[next]===r.n)||(after!==partner&&sizes[after]===r.n);
        if(exposed&&r.n<=2&&!power){
          let higher=0;
          for(let rank=r.rank+1;rank<=17;rank++)if(unseen[rank]>=r.n)higher+=unseen[rank];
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
          if(r.type==='rocket'||(r.type==='bomb'&&!(unseen[16]&&unseen[17])&&!unseen.slice(r.rank+1).includes(4)))score+=1000;
          score+=12;
          if(pool.length<=12 && !candidates(pool,r).length)score+=110;
          else if(power)score+=40;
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
        if(!target&&canFeed&&r.n===sizes[next])score+=20-1.2*r.rank;
        if(power&&!m.remainder&&danger>4)score-=6;
      }
      options.push({cards:m.cards,rule:r,score,splitPower,remainder:m.remainder});
    }
    options.sort((a,b)=>b.score-a.score);
    return options;
  }
  function bestMove(s,options){
    if(s.level===4&&options.length>1&&s.sizes.reduce((a,b)=>a+b,0)<=13)
      return endgame(s,publicPool(s),options);
    return options[0].cards;
  }

  // One plan per turn, independent of the opponent difficulty. A hint never
  // executes a move. Every legal rank combination remains reachable.
  function hints(state){
    const s={...state,level:4},all=candidates(s.hand,null);
    const moves=s.target?all.filter(m=>beats(m.rule,s.target)):all;
    if(!moves.length)return [];
    const options=rankMoves(s,all,moves);
    const support=cooperate(s);
    const pick=support===undefined?bestMove(s,options):support;
    const key=cards=>cards?cards.map(c=>c.r).sort((a,b)=>a-b).join(','):'pass';
    const top=key(pick),first=options.find(m=>key(m.cards)===top);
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
  function endgame(s,pool,options){
    const {player:p,landlord:lord,hand,sizes,owner,target}=s;
    const a=(p+1)%3,b=(p+2)%3;
    const bottom=new Set(s.bottom.map(c=>c.id));
    const fixed=pool.filter(c=>bottom.has(c.id)),free=pool.filter(c=>!bottom.has(c.id));
    const need=sizes[a]-(a===lord?fixed.length:0);
    if(need<0||need>free.length||pool.length!==sizes[a]+sizes[b])return options[0].cards;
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
    // A player with one card who passed on a single probably cannot beat
    // it. Prefer these deals but keep all deals if a voluntary pass conflicts.
    if(s.singleCeiling){
      const likely=splits.filter(mask=>free.every((c,i)=>{
        const q=mask&(1<<i)?a:b;
        return sizes[q]!==1||c.r<=s.singleCeiling[q];
      }));
      if(likely.length&&likely.length<splits.length)splits.splice(0,splits.length,...likely);
    }
    const wins=options.map(()=>0),budget={left:18000};
    let samples=0;
    const solved=new Map();
    for(const mask of splits.slice(0,18)){
      const h=[[],[],[]];h[p]=hand;
      for(let i=0;i<free.length;i++)h[mask&(1<<i)?a:b].push(free[i]);
      if(lord!==p)h[lord].push(...fixed);
      const key=h[a].map(c=>c.r).sort((x,y)=>x-y).join(',');
      let results=solved.get(key);
      if(!results){
        const evaluate=solver(h,lord,budget);
        results=[];
        for(const m of options){
          const landlordWins=evaluate(p,owner,target,m);
          if(budget.left<0)break;
          results.push(landlordWins===(p===lord)?1:0);
        }
        if(budget.left<0)break; // do not favor the first moves on partial searches
        solved.set(key,results);
      }
      for(let i=0;i<options.length;i++)wins[i]+=results[i];
      samples++;
    }
    let best=0;
    if(samples===splits.length||samples>=4){
      for(let i=1;i<wins.length;i++)if(wins[i]>wins[best])best=i;
    }
    return options[best].cards;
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
    function search(state,p,owner,target){
      if(--budget.left<0)return false;
      if(p===owner){target=null;owner=-1;}
      const key=state+'|'+p+'|'+(target?owner+target.type+','+target.rank+','+target.n:'');
      if(memo.has(key))return memo.get(key);
      const held=state&handMasks[p],side=p===lord,next=(p+1)%3;
      let list=legal.get(held);
      if(!list){
        list=candidates(h[p].filter(c=>held&bits.get(c.id)),null);
        for(const m of list)m.bits=maskFor(m.cards);
        list.sort((x,y)=>y.rule.n-x.rule.n);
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

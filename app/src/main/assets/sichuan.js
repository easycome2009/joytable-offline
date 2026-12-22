/* Local Sichuan tables. Public information only, simplified zero-sum scoring. */
(function(root){
  'use strict';
  const {Mahjong,isWin}=root.MahjongGame;
  const suit=t=>Math.floor(t/9), suits=[0,1,2];
  const byRank=(a,b)=>a-b;
  const label=['万','筒','条'];
  class Sichuan extends Mahjong {
    constructor(level,names,dealer,variant='battle',exchange=true){
      super(level,names,dealer,true);
      this.variant=variant;
      this.flow=variant==='flow';
      this.exchangeEnabled=exchange;
      this.phase=exchange?'exchange':'missing';
      this.bans=[-1,-1,-1,-1];
      this.wins=[0,0,0,0];
      this.scores=[0,0,0,0];
      this.exposed=[];
      this.lockedDiscards=[[],[],[],[]];
      this.events=[];
      this.received=[];
      this.turn=this.dealer;
    }
    group(p,k){return this.hands[p].filter(t=>suit(t)===k);}
    weak(p,minimum=0){
      if(!minimum&&(!p||this.level>=3))return root.MahjongStrategy.missingSuit(this.hands[p]);
      const value=k=>{
        const h=this.group(p,k);
        return h.length*20+h.reduce((n,t,i)=>n+(i&&t-h[i-1]<2?2:0),0);
      };
      return suits.filter(k=>this.group(p,k).length>=minimum).sort((a,b)=>value(a)-value(b))[0];
    }
    suggest(p){
      if(!p||this.level>=3)return root.MahjongStrategy.exchangeThree(this.hands[p]);
      const k=this.weak(p,3),h=this.hands[p];
      const weight=t=>h.reduce((n,v)=>n+(suit(v)!==k?0:v===t?5:Math.abs(t-v)===1?2:Math.abs(t-v)===2?1:0),0);
      return h.map((_,i)=>i).filter(i=>suit(h[i])===k).sort((a,b)=>weight(h[a])-weight(h[b])).slice(0,3);
    }
    exchange(indices,direction=1+Math.floor(Math.random()*3)){
      if(this.phase!=='exchange'||indices.length!==3||new Set(indices).size!==3||
        ![1,2,3].includes(direction)||!indices.every(i=>Number.isInteger(i)&&i>=0&&i<this.hands[0].length)||
        new Set(indices.map(i=>suit(this.hands[0][i]))).size!==1)return false;
      const outgoing=this.hands.map((h,p)=>(p?this.suggest(p):indices).map(i=>h[i]));
      this.hands.forEach((h,p)=>{
        for(const t of outgoing[p])h.splice(h.indexOf(t),1);
        const incoming=outgoing[(p+4-direction)%4];
        h.push(...incoming);h.sort(byRank);
        if(!p)this.received=incoming.slice();
      });
      this.direction=direction;
      this.phase='missing';
      return true;
    }
    declare(k){
      if(this.phase!=='missing'||!suits.includes(k))return false;
      this.bans=[k,this.weak(1),this.weak(2),this.weak(3)];
      this.phase='discard';
      if(this.turn!==0&&this.canWin(this.turn))this.win(this.turn,true);
      return true;
    }
    absent(p){return !this.flow&&this.wins[p]>0;}
    nextPlayer(p){
      for(let d=1;d<=4;d++)if(!this.absent((p+d)%4))return (p+d)%4;
      return p;
    }
    nextDealer(){return this.firstDealer==null?this.dealer:this.firstDealer;}
    forced(p){return this.group(p,this.bans[p]).length>0;}
    allowed(p,t){return suit(t)===this.bans[p]||!this.forced(p);}
    canWin(p,t){
      if(this.absent(p)||this.bans[p]<0||this.forced(p)||suit(t)===this.bans[p])return false;
      const h=t===undefined?this.hands[p]:this.hands[p].concat(t);
      if(isWin(h,this.melds[p].length))return true;
      // A concealed quad can be two pairs in a Sichuan seven-pairs hand.
      return h.length===14&&h.slice().sort(byRank).every((x,i,a)=>i%2===0||a[i-1]===x);
    }
    canMeld(p,t){return !this.wins[p]&&suit(t)!==this.bans[p];}
    selfGangs(p){return super.selfGangs(p).filter(g=>this.canMeld(p,g.t));}
    selfWin(){
      if(this.turn!==0||this.phase!=='discard'||!this.canWin(0))return false;
      this.win(0,true);return true;
    }
    chooseDiscard(p){
      if(this.level<3&&this.forced(p))return this.group(p,this.bans[p])[0];
      return super.chooseDiscard(p);
    }
    discard(p,t){
      if(!this.allowed(p,t)||this.absent(p))return false;
      return super.discard(p,t);
    }
    view(p,level=this.level){
      const v=root.MahjongStrategy.observe(this.hands[p],this.discards,this.melds,p,this.wall.length,level,this);
      v.live.fill(0,27);
      v.ban=this.bans[p];
      return v;
    }
    draw(){
      if(!this.wall.length){this.finishTable();return;}
      const p=this.turn;
      this.drawn=this.wall.pop();
      this.hands[p].push(this.drawn);this.hands[p].sort(byRank);
      this.phase='discard';
      if((p!==0||this.wins[p])&&this.canWin(p)){this.win(p,true);return;}
      if(this.wins[p])this.phase='forced';
    }
    auto(){
      if(this.done)return;
      if(this.phase==='resume'){this.draw();return;}
      if(this.phase==='forced'){
        this.lockedDiscards[this.turn].push(this.drawn);
        this.phase='discard';this.discard(this.turn,this.drawn);return;
      }
      super.auto();
    }
    advanceClaims(){
      // Collect all simultaneous wins before offering any lower-priority claim.
      const hu=this.claims.filter(c=>c.type==='hu');
      if(hu.some(c=>c.p===0)){this.phase='claim';return;}
      if(hu.length){this.resolve(hu.map(c=>c.p),false);return;}
      if(!this.claims.length){this.turn=this.nextPlayer(this.lastFrom);this.draw();return;}
      super.advanceClaims();
    }
    options(){
      if(this.phase!=='claim')return [];
      const win=this.claims.find(c=>c.p===0&&c.type==='hu');
      if(win&&this.claims.some(c=>c.p!==0&&c.type==='hu'))return [win];
      return super.options();
    }
    respond(i){
      if(this.phase!=='claim')return;
      const c=this.options()[i];
      if(c&&c.type==='hu'){
        this.resolve(this.claims.filter(x=>x.type==='hu').map(x=>x.p),false);return;
      }
      super.respond(i);
    }
    win(p,self){this.resolve([p],self);}
    resolve(players,self){
      if(this.done)return;
      const payer=self?null:this.lastFrom;
      if(!this.events.length){
        this.winner=players[0];
        this.firstDealer=players.length>1?payer:players[0];
      }
      for(const p of players){
        const before=this.scores[p];
        let tile=this.lastTile;
        if(self){
          tile=this.hands[p].includes(this.drawn)?this.drawn:this.hands[p][this.hands[p].length-1];
          for(let q=0;q<4;q++)if(q!==p&&!this.absent(q)){this.scores[q]--;this.scores[p]++;}
          if(this.flow){
            // Keep the original thirteen-tile wait. The winning draw is no
            // longer in the wall and must be counted exactly once by the AI.
            const h=this.hands[p],i=h.indexOf(this.drawn);
            const at=i<0?h.length-1:i;
            this.exposed.push(h.splice(at,1)[0]);
          }
        }else{this.scores[p]++;this.scores[payer]--;}
        this.wins[p]++;
        this.events.push({p,payer,self,tile,amount:this.scores[p]-before});
      }
      this.claims=[];
      for(const p of players)this.cue(p,self?'zimo':'hu');
      this.message=players.map(p=>this.names[p]).join('、')+(self?'自摸':'胡牌');
      if(!this.flow&&this.wins.filter(Boolean).length>=3){this.finishTable();return;}
      this.turn=this.nextPlayer(players[players.length-1]);
      this.phase='resume';
    }
    finishTable(){
      this.done=true;this.phase='done';
      this.message=this.events.length?'本局胡牌 '+this.events.length+' 次':'本局流局';
      if(!this.events.length)this.cue(0,'draw');
    }
  }
  root.MahjongGame.Sichuan=Sichuan;
})(typeof globalThis!=='undefined'?globalThis:this);

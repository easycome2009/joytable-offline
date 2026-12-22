const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const base=path.join(__dirname,'../app/src/main/assets');
require(base+'/cards');require(base+'/strategy');
const {Landlord,candidates,classify}=CardGame;
const ranks=m=>m.cards?Array.from(m.cards,c=>c.r).sort((a,b)=>a-b).join(','):'pass';
function setup(g,hand,target=[],lord=0,next=10,previous=10,owner=2){
  const used=Array(18).fill(0);
  function make(rs){return rs.map(r=>({r,s:used[r],id:r+'-'+used[r]++}));}
  g.phase='play';g.landlord=lord;g.highBid=1;g.turn=0;g.bottom=[];
  g.hands=[make(hand),Array(next),Array(previous)];
  g.lastCards=make(target);g.last=classify(g.lastCards);g.lastPlayer=g.last?owner:null;
  g.played=g.lastCards.slice();
  return g;
}
const suggest=(...args)=>CardStrategy.hints(setup(new Landlord(),...args).strategyState(0));
assert.equal(ranks(suggest([4,4,5,9,12],[3])[0]),'5'); // keep the pair
assert.equal(ranks(suggest([3,4,5,6,7,9,10],[3])[0]),'9'); // keep the straight
assert.equal(ranks(suggest([3,4,5,6,7,16,17])[0]),'16,17');
assert.equal(ranks(suggest([4,4,4,4],[3,3])[0]),'4,4,4,4');
assert.equal(ranks(suggest([3,3,6,6,10,11],[],2,1)[0]),'3');
assert.equal(suggest([3,4],[17]).length,0);
const open=suggest([3,3,3,4,4,5,6,7,8,11,12]);
assert.equal(new Set(open.slice(0,4).map(m=>m.rule.type)).size,4);
const wings=suggest([5,5,5,7,7,7,8,9,10],[4,4,4,3]);
assert.notEqual(wings[0].rule.rank,wings[1].rule.rank);
assert(wings.some(m=>ranks(m)==='5,5,5,9'));
for(let level=0;level<5;level++){
  for(const [hand,target,n,want] of [
    [[5,8,10,17],[4],1,'17'],[[6,6,9,9,15,15],[5,5],2,'15,15']
  ]){
    const g=setup(new Landlord(level),hand,target,1,n,2);
    for(const p of [1,2])g.hands[p]=new Proxy(g.hands[p],{get(h,k){
      if(k==='length')return h.length;throw Error('hidden hand read '+k);
    }});
    assert.equal(ranks(CardStrategy.hints(g.strategyState(0))[0]),want);
    assert.strictEqual(g.auto(0),null);assert.equal(ranks({cards:g.lastCards}),want);
  }
  const known=setup(new Landlord(level),[5,9,12,17],[4],1,1,2);
  known.bottom=[{r:8,id:'8-0'}];
  assert.equal(ranks(CardStrategy.hints(known.strategyState(0))[0]),'9');
  const forced=setup(new Landlord(level),[5,5,5,5,9,12,13],[4],1,1,2);
  forced.bottom=[{r:17,id:'17-0'}];
  assert.equal(ranks(CardStrategy.hints(forced.strategyState(0))[0]),'5,5,5,5');
}

// Run the real button bindings. A hint, including a suggested pass, never
// plays for the user. Repeating reuses the cached plan until the turn changes.
let scenario,active,plans=0;
const app={innerHTML:''},toast={style:{}};
const ui={console,document:{getElementById:id=>id==='app'?app:toast,querySelector:()=>null},
  setTimeout(){},clearTimeout(){},setInterval(){}};
ui.window=ui;vm.createContext(ui);
for(const name of ['cards','strategy','ui'])vm.runInContext(fs.readFileSync(base+'/'+name+'.js','utf8'),ui);
ui.CardGame.Landlord=class extends ui.CardGame.Landlord{
  constructor(level){super(level);active=setup(this,...scenario);}
};
const plan=ui.CardStrategy.hints;
ui.CardStrategy.hints=s=>{plans++;return plan(s);};
scenario=[[4,4,5,9,12],[3]];ui.startCards();
assert(app.innerHTML.includes('from-right')&&app.innerHTML.includes('阿杰出牌'));
const picks=[];
for(let i=0;i<5;i++){
  ui.hintCards();
  assert(app.innerHTML.includes('from-right')&&app.innerHTML.includes('阿杰出牌'));
  assert(app.innerHTML.includes((i%4+1)+'/4 单张')&&app.innerHTML.includes('换一手'));
  picks.push(app.innerHTML.match(/class="card [^"]*selected"[^>]*chooseCard\('([^']+)'/)[1]);
}
assert.equal(plans,1);assert.equal(new Set(picks.slice(0,4)).size,4);
assert.equal(picks[0],picks[4]);assert.equal(active.history.length,0);
ui.chooseCard(picks[0]);assert(!app.innerHTML.includes('换一手'));
ui.hintCards();ui.hintCards();ui.passCards();assert(!active.hint);
assert(app.innerHTML.includes('from-right')&&app.innerHTML.includes('阿杰出牌'));
active.pass(1);active.hands[2]=[{r:3,id:'3-1'},{r:8,id:'8-0'},{r:9,id:'9-1'}];
active.play(2,active.hands[2].slice(0,1));ui.hintCards();
assert.equal(active.hint.index,0);
scenario=[[4,4,6,6,9],[3,3],2,4,8,1];ui.startCards();ui.hintCards();
assert(app.innerHTML.includes('from-left')&&app.innerHTML.includes('小晴出牌'));
assert(app.innerHTML.includes('建议不出'));assert(!app.innerHTML.includes(' selected"'));
ui.hintCards();assert(app.innerHTML.includes('2/3 对子'));assert.equal(active.history.length,0);
ui.playCards();assert.equal(active.history.length,1);assert(!active.hint);
assert(app.innerHTML.includes('from-me')&&app.innerHTML.includes('我出牌'));
ui.hintCards();assert(!active.hint);

let seed=231617,turns=0;
Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
for(let i=0;i<100;i++){
  const g=new Landlord(i%5);g.bidTurn=i%3;g.bid(g.bidTurn,3);
  for(let j=0;!g.done&&j<165;j++){
    if(g.turn!==0){assert.strictEqual(g.auto(g.turn),null);continue;}
    const options=CardStrategy.hints(g.strategyState(0)),legal=candidates(g.hands[0],g.last);
    const actual=options.filter(m=>m.cards).map(ranks);
    assert.equal(actual.length,new Set(actual).size);
    assert.deepEqual(new Set(actual),new Set(legal.map(ranks)));
    assert(!options.some((m,k)=>!m.cards&&(!g.last||k!==0)));
    const m=options[0];turns++;
    assert.strictEqual(m&&m.cards?g.play(0,m.cards):g.pass(0),null);
  }
  assert(g.done);
}
console.log('PASS: hint ranking, blocks, UI rotation and all legal replies in',turns,'turns across 100 games');

const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const base=path.join(__dirname,'../app/src/main/assets');
let pending=[],active,scenario;
const app={innerHTML:'',querySelectorAll(){return []}},toast={textContent:'',style:{}};
const context={console,Math,Set,Date,document:{hidden:false,getElementById(id){return id==='app'?app:toast},querySelector(){return null}},
  setTimeout(fn,delay){pending.push({fn,delay});return pending.length},clearTimeout(){},setInterval(){}};
context.window=context;vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(base,'cards.js'),'utf8'),context);
const Base=context.CardGame.Landlord;
context.CardGame.Landlord=class extends Base{
  constructor(level){super(level);active=this;this.landlord=1;this.phase='play';this.turn=0;this.highBid=1;
    this.hands=[scenario.hand.map((r,i)=>({r,s:i,id:r+'-'+i})),[{r:8,id:'8-0'}],[{r:9,id:'9-0'}]];
    this.last=context.CardGame.classify(scenario.target.map((r,i)=>({r,id:'t'+i})));
    this.lastPlayer=2;this.lastCards=[];this.messages=['','',''];this.played=[];this.history=[];this.bottom=[];
  }
};
vm.runInContext(fs.readFileSync(path.join(base,'ui.js'),'utf8'),context);
function start(hand,target){scenario={hand,target};pending=[];context.startCards();}
function runAuto(){const task=pending.find(x=>x.delay===650);assert(task);task.fn();}
start([3,4,5],[17]);assert(toast.textContent.includes('自动跳过'));assert.equal(active.turn,0);runAuto();assert.equal(active.turn,1);assert.equal(active.messages[0],'不出');
start([3,4,16,17],[15]);assert(!pending.some(x=>x.delay===650));assert.equal(active.turn,0); // rocket is legal
start([3,3,3,3,4],[15]);assert(!pending.some(x=>x.delay===650)); // a bomb is legal
start([3,4],[17]);const old=active;const scheduled=pending.find(x=>x.delay===650);context.passCards();assert.equal(old.turn,1);scheduled.fn();assert.equal(old.turn,1);assert.equal(old.history.length,1);
start([3,4],[17]);const stale=pending.find(x=>x.delay===650);context.goHome();stale.fn();assert(app.innerHTML.includes('游戏'));
console.log('PASS: automatic pass, legal rocket/bomb, manual pass and stale timer');

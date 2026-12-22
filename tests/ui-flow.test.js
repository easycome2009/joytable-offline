/* Exercise the screen bindings using representative hands without an Android device. */
const assert=require('assert'), fs=require('fs'), vm=require('vm'), path=require('path');
const app={innerHTML:'',children:[],appendChild(node){this.children.push(node);}}, toast={style:{},textContent:''};
class FakeMahjong {
  constructor(){this.hands=[[0,9,18,33,1,2,3,4,5,6,7,8,27,31],[1],[2],[3]];this.melds=[[],[],[],[]];this.discards=[[],[],[],[]];this.wall=Array(80);this.turn=0;this.phase='discard';this.message='轮到你';this.done=false;}
  wind(p){return "东南西北"[p];} nextDealer(){return 0;} selfGangs(){return [];} discard(p,t){this.onSound(p,'discard',t);this.hands[p].splice(this.hands[p].indexOf(t),1);this.discards[p].push(t);this.done=true;this.message='结束';}
}
class FakeLandlord {
  constructor(){this.hands=[[{r:3,s:0,id:'low'},{r:14,s:1,id:'ace'},{r:17,s:0,id:'joker'}],[],[]];this.bottom=[];this.landlord=0;this.phase='play';this.turn=0;this.last=null;this.lastPlayer=null;this.done=false;this.highBid=3;this.multiplier=1;this.messages=['','',''];}
  play(p,cards){assert.strictEqual(p,0);assert.deepStrictEqual(Array.from(cards,c=>c.id),['ace']);this.last={type:'single',rank:14};this.done=true;this.winner=0;this.scores=[6,-3,-3];return null;}
}
const context={document:{getElementById:id=>id==='app'?app:toast,createElement:()=>({innerHTML:'',className:''})},CardGame:{Landlord:FakeLandlord},MahjongGame:{Mahjong:FakeMahjong,isWin:()=>false},setTimeout:()=>1,clearTimeout:()=>{},console,Set,Math};
const audio={music:true,effects:true,played:[],isMusicEnabled(){return this.music;},isEffectsEnabled(){return this.effects;},setMusicEnabled(v){this.music=v;},setEffectsEnabled(v){this.effects=v;},sound(n){this.played.push(n);},openChess(){},say(p,key){this.played.push(p+":"+key);}};context.NativeGame=audio;
let time=1,tick;const timer={dataset:{},classList:{toggle(){}}};
context.setInterval=fn=>{tick=fn;};context.Date={now:()=>time};
context.document.getElementById=id=>id==='app'?app:id==='turn-watch'?timer:toast;
let modal=false;context.document.querySelector=()=>modal;
function advance(t){for(let i=0;i<t;i++){time+=1000;tick();}}
context.window=context;vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/src/main/assets/ui.js'),'utf8'),context);
context.startMahjong();assert(app.innerHTML.includes('mahjong-scene'));assert(app.innerHTML.includes('tiles/9.svg'));assert(app.innerHTML.includes('tiles/18.svg'));assert(app.innerHTML.includes('tiles/33.svg'));assert.strictEqual((app.innerHTML.match(/onclick="chooseTile\(/g)||[]).length,14);
context.chooseTile(2);assert(app.innerHTML.includes('selected'));context.chooseTile(0);assert(!audio.played.includes('tile'));assert.strictEqual((app.innerHTML.match(/ selected/g)||[]).length,1);context.chooseTile(0);assert(app.innerHTML.includes('本局流局'));
context.goHome();context.startCards();const hand=app.innerHTML.split('hand cards-hand')[1];assert(hand.indexOf('>大王<')<hand.indexOf('>A<'));assert(hand.indexOf('>A<')<hand.indexOf('>3<'));context.chooseCard('ace');assert(app.innerHTML.includes('selected'));context.playCards();assert(app.innerHTML.includes('恭喜获胜'));
assert(audio.played.includes('shuffle'));assert(audio.played.includes('tile'));assert(audio.played.includes('0:mj0'));assert(audio.played.includes('0:single14'));assert(audio.played.includes('card'));assert(audio.played.includes('win'));
const toggle={textContent:''};context.toggleMusic(toggle);assert.strictEqual(audio.music,false);assert(toggle.textContent.includes('关'));context.toggleEffects(toggle);assert.strictEqual(audio.effects,false);const count=audio.played.length;context.startCards();assert.strictEqual(audio.played.length,count);context.toggleEffects(toggle);context.startCards();assert(audio.played.length>count);
audio.music=true;audio.effects=false;context.refreshAudioSettings();context.soundSettings();assert(app.children[0].innerHTML.includes('背景音乐：开'));assert(app.children[0].innerHTML.includes('游戏音效：关'));
console.log('PASS: game screens, sound events, independent settings and chess-to-hall settings refresh');

context.toggleEffects(toggle);context.startMahjong();
const reminders=()=>audio.played.filter(c=>c.includes('wait')).length;
advance(14);assert.equal(reminders(),0);modal=true;advance(8);modal=false;
context.pausePrompts(true);advance(5);context.pausePrompts(false);assert.equal(reminders(),0);
advance(1);assert.equal(reminders(),1);advance(25);assert.equal(reminders(),2);advance(80);assert.equal(reminders(),2);
assert.deepEqual(audio.played.filter(c=>c.includes('wait')).map(c=>c.split(':')[0]),['1','1']);
context.goHome();advance(30);assert.equal(reminders(),2);
console.log('PASS: 15/40 second reminders, pause, limit and cancellation');

const saved=new Map();
context.localStorage={getItem:key=>saved.get(key)??null,setItem:(k,v)=>saved.set(k,v)};
const item={closest:()=>({remove(){}})};
context.startCards();context.difficulty();
assert.equal((app.children.at(-1).innerHTML.match(/onclick="setLevel/g)||[]).length,5);
context.setLevel(4,item);assert(app.innerHTML.includes('难度 · 巅峰'));
assert.equal(saved.get('level.cards'),'4');
context.startMahjong();context.difficulty();assert(app.children.at(-1).innerHTML.includes('巅峰'));
context.setLevel(5,item);assert(!saved.has('level.mahjong'));
context.setLevel(4,item);assert.equal(saved.get('level.mahjong'),'4');
context.setLevel(2,item);assert.equal(saved.get('level.mahjong'),'2');
assert.equal(saved.get('level.cards'),'4');
console.log('PASS: five landlord levels, separate Mahjong preferences, invalid level rejected');

// A redraw must not double-submit, a draw is still a new game.
const records=[];
audio.recordRound=(id,game,points,level,detail)=>{
  records.push({id,game,points,level,detail});
  return JSON.stringify({all:{points:6,games:records.length}});
};
context.startCards();context.chooseCard('ace');context.playCards();
context.setLevel(3,item);
assert.equal(records.length,1);
assert.equal(records[0].game,'cards');assert.equal(records[0].points,6);
context.startMahjong();context.chooseTile(0);context.chooseTile(0);
assert.equal(records.length,2);
assert.equal(records[1].game,'mahjong');assert.equal(records[1].points,0);
assert.notEqual(records[0].id,records[1].id);
assert(app.innerHTML.includes('换玩法'));
context.goHome();assert(app.innerHTML.includes('mahjongSetup()'));
context.document.querySelector=selector=>selector==='.setup-overlay'?app.children.at(-1):null;
context.mahjongSetup();const setup=app.children.at(-1);
assert(setup.innerHTML.includes('血战到底')&&setup.innerHTML.includes('血流成河'));
context.changeSetup('flow');context.changeSetup(1);context.changeSetup('exchange');
assert(setup.innerHTML.includes('换三张　关'));
for(const script of ['cards','mahjong-strategy','mahjong','sichuan'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/src/main/assets/'+script+'.js'),'utf8'),context);
context.beginTable();
assert.equal(saved.get('mahjong.variant'),'flow');
assert.equal(saved.get('level.mahjong'),'1');
assert(app.innerHTML.includes('请选择定缺花色'));
context.goHome();context.mahjongSetup();
assert(app.children.at(-1).innerHTML.includes('换三张　关'));
context.changeSetup('battle');context.changeSetup('exchange');context.beginTable();
context.autoExchange();assert(app.innerHTML.includes('3/3'));
context.swapThree();assert(app.innerHTML.includes('换入'));
context.pickMissing(2);assert(app.innerHTML.includes('血战到底'));
assert.equal(records.length,2);
console.log('PASS: score bridge, no duplicate settlement, setup, preferences, exchange and missing suit');


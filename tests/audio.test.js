const assert=require('assert'),path=require('path'),fs=require('fs');
const assets=path.join(__dirname,'../app/src/main/assets/audio');
require('../app/src/main/assets/cards.js');
require('../app/src/main/assets/mahjong.js');
function checkClip(name){
  const wav=fs.readFileSync(path.join(assets,name+'.wav'));
  assert(wav.toString('ascii',0,4)==='RIFF' && wav.toString('ascii',8,12)==='WAVE');
  const hz=wav.readUInt32LE(24),channels=wav.readUInt16LE(22);
  assert.strictEqual(wav.readUInt16LE(34),16);
  let sum=0;
  for(let i=44;i<wav.length;i+=2)sum+=wav.readInt16LE(i)**2;
  const rms=Math.sqrt(sum/((wav.length-44)/2));
  assert(rms>1200,name+' too quiet: '+rms);
  if(name.startsWith('voices/'))assert((wav.length-44)/(2*channels*hz)<(name.includes('_wait')?3.2:.85),name);
  return wav;
}
const cues='bid0 bid1 bid2 bid3 pass skip triple three1 three2 straight pairs plane plane1 plane2 four2 four22 bomb rocket hu zimo chi peng gang check draw wait0 wait1 wait2'.split(' ');
for(let i=3;i<=17;i++){cues.push('single'+i);if(i<=15)cues.push('pair'+i);}
for(let i=0;i<34;i++)cues.push('mj'+i);
let clips=0;
cues.push('angang','bugang','minggang');
for(const name of cues){
  const mahjong=/^(mj\d+|wait\d|chi|peng|gang|angang|bugang|minggang|hu|zimo|draw)$/.test(name);
  const voices=[];
  for(const bank of mahjong?'mfjz':'mfj'){
    const clip=checkClip('voices/'+bank+'_'+name);
    assert(!voices.some(v=>v.equals(clip)),bank+' duplicates another seat on '+name);
    voices.push(clip);clips++;
  }
}
assert.equal(clips,325);
for(const name of 'wood click capture blast flight rattle slap stone music table win lose'.split(' '))checkClip(name);
for(const claim of ['chi','peng','gang','hu']){
  const g=new MahjongGame.Mahjong(),heard=[];
  g.onSound=(p,type,t)=>heard.push([p,type,t]);
  g.turn=3;g.phase='discard';g.hands=[[0,2,1,1,1],[],[],[1]];
  if(claim==='hu')g.hands[0]=[0,2,3,4,5,6,7,8,9,9,9,27,27];
  assert(g.discard(3,1));
  const i=g.options().findIndex(c=>c.type===claim);
  assert(i>=0);g.respond(i);
  assert.deepStrictEqual(heard.slice(0,2),[[3,'discard',1],[0,claim,undefined]]);
}
const g=new MahjongGame.Mahjong(), heard=[];
g.onSound=(p,type,t)=>heard.push([p,type,t]);
g.turn=1;g.phase='discard';g.hands=[[],[32],[],[]];g.auto();
assert.deepStrictEqual(heard[0],[1,'discard',32]);
g.win(2,true);assert.strictEqual(heard.at(-1)[1],'zimo');
console.log('PASS:',clips,'non-silent distinct voice clips, music and actions, computer discard, chi, peng, gang, hu, self-draw');

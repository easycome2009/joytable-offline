(function(){
  const app=document.getElementById('app'), toast=document.getElementById('toast');
  let meldPause=false, mahVoiceUntil=0, game=null, mode='hall', selected=new Set(), selectedTile=-1, epoch=0, toastTimer, animateDeal=false, resultPlayed=false;
  let musicOn=window.NativeGame?NativeGame.isMusicEnabled():true, effectsOn=window.NativeGame?NativeGame.isEffectsEnabled():true;
  let voiceOn=!window.NativeGame||!NativeGame.isVoiceEnabled||NativeGame.isVoiceEnabled();
  let waiting='',elapsed=0,reminders=0,reminderIndex=0,prevTick=0,appPaused=false;
  function watch(key){
    if(waiting!==key){waiting=key;elapsed=0;reminders=0;prevTick=Date.now();}
    return key?`<span class="turn-watch${elapsed>=15000?' late':''}" id="turn-watch">⏱ ${Math.floor(elapsed/1000)}秒</span>`:'';
  }
  window.pausePrompts=value=>{appPaused=value;prevTick=Date.now();};
  function tick(){
    const now=Date.now(),delta=Math.max(0,Math.min(1000,now-prevTick));prevTick=now;
    if(!waiting||appPaused||document.hidden||document.querySelector('.info-modal'))return;
    const label=document.getElementById('turn-watch');
    if(!label)return;
    elapsed+=delta;
    const age=Math.floor(elapsed/1000);
    if(label.dataset.age!==String(age)){
      label.dataset.age=String(age);
      label.textContent='⏱ '+age+'秒';
      label.classList.toggle('late',age>=15);
    }
    if(reminders<2 && age>=(reminders===0?15:40)){
      const n=reminderIndex++%3;
      // One speaker for the whole wait, even when the reminder line changes.
      const speaker=mode==='mahjong'&&game.variant?game.nextPlayer(0):mode==='cards'&&game.lastPlayer===2?2:1;
      say(speaker,'wait'+n);reminders++;
    }
  }
  if(window.setInterval)window.setInterval(tick,250);
  const levels=['新手','普通','高手','大师','巅峰'];
  const levelCount=key=>['cards','mahjong'].includes(key)?levels.length:0;
  function readLevel(key){
    try{
      const saved=window.localStorage.getItem('level.'+key);
      if(saved!==null&&levels.slice(0,levelCount(key)).some((_,i)=>String(i)===saved))return Number(saved);
    }catch(_){}
    return 3;
  }
  window.difficulty=function(){
    const d=document.createElement('div');d.className='info-modal';
    const details=mode==='mahjong'?[game.variant?'碰牌少，出牌更随性':'吃碰少，出牌更随性','优先保留对子和相邻牌','计算听牌余量，兼顾吃碰与搭子',game.variant?'计算进张，比较碰杠与听牌机会':'计算进张，比较吃碰杠与听牌机会','推演两步进张，牌局尾声防点炮']:['喜欢小牌型，出牌更随性','优先出长牌型，配合队友','保留炸弹，封堵报单，给队友送牌','本地神经网络判断牌局，配合队友','神经网络出牌，结合记牌推演残局'];
    d.innerHTML=`<div class="info-box level-box"><h2>${mode==='cards'?'斗地主':'麻将'}难度</h2><p>本局立即生效，下一局沿用</p>${levels.slice(0,levelCount(mode)).map((name,i)=>`<button class="level-item ${game.level===i?'current':''}" onclick="setLevel(${i},this)"><b>${name}</b><span>${details[i]}</span></button>`).join('')}<div class="dialog-actions"><button class="gold" onclick="this.closest('.info-modal').remove()">返回</button></div></div>`;
    app.appendChild(d);
  };
  window.setLevel=function(i,el){
    if(!game||!Number.isInteger(i)||i<0||i>=levelCount(mode))return;
    game.level=i;try{window.localStorage.setItem('level.'+mode,String(i));}catch(_){}
    el.closest('.info-modal').remove();
    if(mode==='mahjong')drawMahjong();else drawCards();
  };
  window.rotateTable=()=>{if(window.NativeGame&&NativeGame.rotateTable)NativeGame.rotateTable();};
  function scene(){watch('');if(window.NativeGame&&NativeGame.scene)NativeGame.scene(mode);}
  function say(p,key){if(window.NativeGame&&NativeGame.say&&effectsOn&&voiceOn)NativeGame.say(p,key);}
  function announcePlay(p){
    const rule=game.last;
    sound('card');
    if(!rule)return;
    const type=rule.type;
    if(type==='bomb'||type==='rocket')sound('blast');
    if(type.startsWith('plane')||type==='rocket')sound('flight');
    say(p,type==='single'||type==='pair'?type+rule.rank:type);
  }
  function mahjongCue(p,type,t,voice){
    const now=Date.now();
    if(effectsOn&&voiceOn)mahVoiceUntil=Math.max(now,mahVoiceUntil)+750;
    const sameWin=type==='hu'&&meldPause;
    if(type!=='discard')meldPause=true;
    if(type==='discard'){sound('tile');say(p,'mj'+t);}
    else {if(!sameWin)sound(type==='gang'?'rattle':'capture');say(p,voice||type);}
  }
  window.toggleVoice=function(el){
    voiceOn=!voiceOn;
    if(window.NativeGame&&NativeGame.setVoiceEnabled)NativeGame.setVoiceEnabled(voiceOn);
    el.textContent='语音报牌：'+(voiceOn?'开':'关');
  };
  function sound(name){if(window.NativeGame&&effectsOn)NativeGame.sound(name);}
  window.refreshAudioSettings=function(){if(window.NativeGame){musicOn=NativeGame.isMusicEnabled();effectsOn=NativeGame.isEffectsEnabled();}};
  window.previewAudio=function(){
    if(!effectsOn){notify('请先打开游戏音效');return;}
    sound(mode==='mahjong'?'tile':'card');
    say(1,mode==='mahjong'?'mj32':'pair14');
  };
  window.soundSettings=function(){const d=document.createElement('div');d.className='info-modal';d.innerHTML=`<div class="info-box sound-settings"><h2>声音设置</h2><p>关闭游戏音效会同时静音报牌。</p><div class="sound-options"><button class="gold" onclick="toggleMusic(this)">背景音乐：${musicOn?'开':'关'}</button><button class="gold" onclick="toggleEffects(this)">游戏音效：${effectsOn?'开':'关'}</button><button class="gold" onclick="toggleVoice(this)">语音报牌：${voiceOn?'开':'关'}</button></div><div class="dialog-actions"><button class="gold" onclick="previewAudio()">试听</button><button class="gold primary" onclick="this.closest('.info-modal').remove()">完成</button></div></div>`;app.appendChild(d);};
  window.toggleMusic=function(el){musicOn=!musicOn;if(window.NativeGame)NativeGame.setMusicEnabled(musicOn);el.textContent='背景音乐：'+(musicOn?'开':'关');};
  window.toggleEffects=function(el){effectsOn=!effectsOn;if(window.NativeGame)NativeGame.setEffectsEnabled(effectsOn);el.textContent='游戏音效：'+(effectsOn?'开':'关');};
  if(document.addEventListener)document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('button')&&!e.target.closest('.tile,.card,.actions,[onclick*=previewAudio]'))sound('select');});
  const names=['我','小晴','阿杰','老周'], avatars=['🙂','👩','👨','👴'];
  function notify(s){toast.textContent=s;toast.style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.style.display='none',1800);}
  function button(t,action,extra=''){return `<button class="gold ${extra}" onclick="${action}">${t}</button>`;}
  function seat(p,cls,sub,active){const turnText=mode==='cards'&&game&&game.phase==='bid'?'正在叫分':mode==='mahjong'&&game&&['exchange','missing','claim'].includes(game.phase)?'等待操作':'轮到出牌';return `<div class="seat ${cls} ${active?'active':''}"><div class="avatar avatar-${p}">${mode==='cards'&&game&&game.phase==='play'&&game.landlord===p?'<b class="landlord-badge">地主</b>':''}</div><div class="seat-info"><strong>${mode==='mahjong'&&game.dealer===p?'<b class="east-badge">庄</b>':''}${names[p]}</strong><span>${sub}</span></div>${active?`<div class="turn-dot">${turnText}</div>`:''}</div>`;}
  window.goHome=function(){epoch++;game=null;mode='hall';scene();refreshScores();selected.clear();if(window.NativeGame){musicOn=NativeGame.isMusicEnabled();effectsOn=NativeGame.isEffectsEnabled();}app.innerHTML=`<div class="hall"><div class="hall-head"><div class="brand">欢乐小牌桌<small>好时光，一起玩</small></div>${pointsButton()}<button class="gold rotate-hall" onclick="rotateTable()">旋转</button><button class="gold sound-hall" onclick="soundSettings()">♫ 声音</button></div><div class="game-grid"><div class="game-card"><div class="art"></div><div class="card-label"><h2>欢乐斗地主</h2>${button('▶ 开始游戏',"startCards()")}</div></div><div class="game-card"><div class="art"></div><div class="card-label"><h2>经典麻将</h2>${button('▶ 开始游戏',"mahjongSetup()")}</div></div><div class="game-card"><div class="art"></div><div class="card-label"><h2>松间象棋</h2>${button('▶ 开始游戏',"openChess()")}</div></div></div><div class="hall-foot">单机离线　·　战绩保存在本机</div></div>`;};
  window.openChess=function(){if(window.NativeGame)NativeGame.openChess();else notify('象棋需要在 Android 应用中打开');};
  function top(title,detail){return `<div class="topbar"><button class="home" aria-label="返回大厅" onclick="confirmHome()">⌂</button>${game.variant?`<button class="tag game-title" onclick="openTableLog()">${title} · 明细 ›</button>`:`<div class="tag game-title">${title}</div>`}<div class="table-tools"><button class="tag" onclick="rotateTable()">旋转</button> <button class="tag difficulty" onclick="difficulty()">难度 · ${levels[game.level]}</button> <button class="tag" onclick="soundSettings()">♫ 声音</button> <button class="tag" onclick="showRules()">玩法说明</button> <span class="tag">${detail}</span></div></div>`;}
  window.confirmHome=function(){if(!game||game.done){goHome();return;}const d=document.createElement('div');d.className='info-modal';d.innerHTML=`<div class="info-box confirm-box"><h2>返回游戏大厅？</h2><p>当前对局将结束，确定要返回吗？</p><div class="dialog-actions"><button class="gold" onclick="this.closest('.info-modal').remove()">继续对局</button><button class="gold primary" onclick="goHome()">返回大厅</button></div></div>`;app.appendChild(d);};
  window.showRules=function(){const content=game.variant?scRules(game):mode==='cards'?'随机一人先叫分，轮流叫 1～3 分，最高分为地主，拿走三张底牌并先出牌。三人都不叫则重新发牌。地主独自对抗两名农民，先出完手牌的一方获胜。支持单张、对子、三张、三带一/一对、顺子、连对、飞机、四带二、炸弹和王炸。炸弹大于普通牌型，王炸最大；炸弹和王炸使积分翻倍。点「提示」看首选，再点「换一手」循环查看其他打法。选好后点「出牌」或「不出」。':'使用 136 张牌：万、筒、条和东南西北中发白，不含花牌。下家可吃，任意玩家可碰、杠或胡；胡牌优先，其次碰杠，再次吃。支持自摸、点炮、暗杠、补杠和七对；有副露时按四组面子加一对将牌判胡。自摸三家各付 1 分，点炮者付 3 分，流局不计分。为了轻松休闲，本玩法不设番种、起胡限制与抢杠胡。'; const d=document.createElement('div');d.className='info-modal';d.innerHTML=`<div class="info-box"><button class="gold" onclick="this.closest('.info-modal').remove()">知道了</button><h2>玩法说明</h2><p>${content}</p><p>电脑对手和全部规则都在本机运行。</p></div>`;app.appendChild(d);};
  const games={all:'全部',cards:'斗地主',mahjong:'麻将',chess:'象棋'};
  const signed=n=>n>0?'+'+n:String(n);
  const formatted=n=>Number(n||0).toLocaleString('zh-CN');
  const tone=n=>n>0?'plus':n<0?'minus':'neutral';
  const escapeText=value=>String(value||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  let book={},section='all';
  window.refreshScores=function(){
    try{if(window.NativeGame&&NativeGame.scores)book=JSON.parse(NativeGame.scores());}catch(_){}
    const badge=document.querySelector('.score-balance');
    if(badge)badge.textContent=formatted((book.all||{}).points);
  };
  function roundKey(){
    return mode+'-'+Date.now()+'-'+epoch+'-'+Math.random().toString(36).slice(2);
  }
  function summary(g){
    if(mode==='cards')return (g.landlord===0?'地主':'农民')+' · '+g.highBid+' 分 × '+g.multiplier+' 倍';
    return roundInfo(g);
  }
  function settleRound(g){
    if(g.recorded)return;
    g.scoreId=g.scoreId||roundKey();
    if(window.NativeGame&&NativeGame.recordRound){
      try{
        const result=NativeGame.recordRound(g.scoreId,mode,g.scores?g.scores[0]:0,g.level,summary(g));
        if(!result)return;
        book=JSON.parse(result);
        g.recorded=true;
      }catch(_){}
    }
  }
  function pointsButton(){
    return `<button class="score-link" onclick="openScoreBook()"><span class="medal">★</span><span>积分 <b class="score-balance">${formatted((book.all||{}).points)}</b></span><span class="record-link">战绩 ›</span></button>`;
  }
  function stamp(ms){
    const t=new Date(ms),pad=n=>String(n).padStart(2,'0');
    return pad(t.getMonth()+1)+'/'+pad(t.getDate())+' '+pad(t.getHours())+':'+pad(t.getMinutes());
  }
  window.tableBack=function(){
    if(closeScoreBook())return;
    const overlay=document.querySelector('.info-modal');
    if(overlay){overlay.remove();return;}
    confirmHome();
  };
  window.closeScoreBook=function(){
    const setup=document.querySelector('.setup-overlay,.hu-log');if(setup){setup.remove();return true;}
    const dialog=document.querySelector('.score-overlay');
    if(!dialog)return false;
    if(dialog.querySelector('.points-rules'))showScores(section);
    else dialog.remove();
    return true;
  };
  window.showScores=function(key){
    const d=document.querySelector('.score-overlay');
    if(!d)return;
    const rules=key==='rules';
    if(!rules)section=key;
    const stats=book[section]||{},n=stats.games||0,w=stats.wins||0;
    const rows=(book.recent||[]).filter(e=>section==='all'||section===e.game);
    const title=section==='all'?'总积分':games[section]+'积分';
    const stat=(label,value)=>`<div><strong>${value}</strong><small>${label}</small></div>`;
    const icons={cards:'♠',mahjong:'發',chess:'帥'};
    const history=rows.map(e=>`<div class="ledger-entry">
      <span class="entry-icon ${e.game}">${icons[e.game]}</span>
      <div><b>${games[e.game]} · ${levels[e.level]}</b><small>${stamp(e.time)}</small></div>
      <div class="entry-detail">${escapeText(e.detail)}</div>
      <div class="entry-delta"><b class="${tone(e.delta)}">${signed(e.delta)}</b><small>总分 ${formatted(e.balance)}</small></div>
    </div>`).join('');
    const content=rules?`<div class="points-rules">
      <h3>斗地主</h3><p>底分取叫分最高值，每次炸弹或王炸翻倍。农民每人按底分 × 倍数加减，地主按两倍加减。队友出完也算你赢。</p>
      <h3>麻将</h3><p>自摸加 3 分，其他三家各减 1 分。点炮者减 3 分，胡牌者加 3 分，另外两家记 0 分。川麻另算，每次自摸向仍在局的各家收 1 分，点炮者向每位胡家付 1 分，整局结束统一记分。</p>
      <h3>松间象棋</h3><p>人机对弈胜加 3 分，负减 3 分。残局、演示和结算后的复盘不计分。</p>
      <h3>战绩统计</h3><p>从 0 分开始，可为负数。每局只结算一次，中途退出不计分。胜率为加分局数除以结算局数，零分或失分会中断连胜。难度按结束时记录。战绩只保存在本机，清除应用数据会丢失。</p>
      </div>`:`<div class="ledger-tabs">${Object.keys(games).map(k=>`<button class="${section===k?'active':''}" onclick="showScores('${k}')">${games[k]}</button>`).join('')}</div>
      <div class="ledger-stats">${stat(title,formatted(stats.points))}${stat('对局',n)}${stat('胜率',n?(100*w/n).toFixed(1)+'%':'—')}${stat('最高连胜',stats.best||0)}</div>
      <div class="ledger-line"><b>最近对局</b><span>${w} 胜　${stats.losses||0} 负　${stats.even||0} 零分</span></div>
      <div class="ledger-list">${history||`<div class="empty-book">${n?'最近 50 局中没有此玩法的记录':'还没有战绩'}<small>${n?'累计分数和胜率已保留':'完成一局对弈，积分会自动记在这里'}</small></div>`}</div>`;
    d.innerHTML=`<section class="info-box ledger"><div class="ledger-head"><button onclick="showScores('${rules?section:'rules'}')">${rules?'‹ 返回':'积分规则'}</button><h2>${rules?'积分规则':'我的战绩'}</h2><button aria-label="关闭" onclick="this.closest('.score-overlay').remove()">×</button></div>${content}</section>`;
  };
  window.openScoreBook=function(){
    refreshScores();
    const d=document.createElement('div');d.className='info-modal score-overlay';
    app.appendChild(d);showScores('all');
  };
  function finish(title,detail,restart){
    if(!resultPlayed){
      resultPlayed=true;
      const delta=game.scores?game.scores[0]:0;
      sound(delta>0?'win':delta<0?'lose':'select');
    }
    settleRound(game);
    const stats=book.all||{},points=game.scores||Array(mode==='cards'?3:4).fill(0);
    const line=game.recorded?`总积分 <b>${formatted(stats.points)}</b>${stats.streak>1?'　'+stats.streak+' 连胜':''}`:
      window.NativeGame&&NativeGame.recordRound?'积分未保存':'';
    const scores=points.map((v,p)=>`<div class="${p===0?'mine':''}"><span>${names[p]}${mode==='cards'&&game.landlord===p?' · 地主':''}${game.variant&&game.wins[p]?' · 胡'+game.wins[p]:''}</span><b class="${tone(v)}">${signed(v)}</b></div>`).join('');
    return `<div class="result"><div class="result-panel point-result"><h2>${title}</h2><p>${detail}</p><div class="round-scores">${scores}</div><div class="round-balance">${line}${mode==='mahjong'?(game.variant?'<button class="switch-table" onclick="openTableLog()">明细</button>':'')+'<button class="switch-table" onclick="mahjongSetup()">换玩法 ›</button>':''}</div>
      ${button('再来一局',restart,'primary')} ${button('战绩','openScoreBook()')} ${button('返回大厅','goHome()')}</div></div>`;
  }
  function schedule(fn,delay=520){const current=epoch;function run(){if(current!==epoch)return;
    if(appPaused||document.hidden||(document.querySelector&&document.querySelector('.info-modal'))){setTimeout(run,300);return;}
    fn();}setTimeout(run,delay);}
  const symbols=['♠','♥','♣','♦'];
  function rank(r){return ({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'小王',17:'大王'})[r]||r;}
  function card(c,clickable=false,idx=0,total=1){
    const joker=c.r>=16,red=c.s===1||c.s===3||c.r===17;
    const tilt=(idx-(total-1)/2)*.11;
    const art=c.r===17?'big':'small';
    const face=joker?
      `<span class="court"><img draggable="false" alt="" src="joker-${art}.svg"><b>${rank(c.r)}</b></span>`:
      `<span class="card-corner"><b class="${c.r===10?'ten':''}">${rank(c.r)}</b><i>${symbols[c.s]}</i></span><span class="card-mark">${symbols[c.s]}</span>`;
    return `<div class="card ${red?'red':''} ${joker?'joker joker-'+art:''} ${selected.has(c.id)&&clickable?'selected':''}" ${clickable?`style="--tilt:${tilt}deg" onclick="chooseCard('${c.id}')"`:''}>${face}</div>`;
  }
  window.startCards=function(){epoch++;mode='cards';scene();game=new CardGame.Landlord(readLevel(mode));selected.clear();animateDeal=true;resultPlayed=false;sound('shuffle');drawCards();advanceCards();};
  window.chooseCard=function(id){if(game.phase!=='play'||game.turn!==0||game.done)return;game.hint=null;selected.has(id)?selected.delete(id):selected.add(id);sound('select');drawCards();};
  window.bid=function(n){if(game.bid(0,n)){say(0,'bid'+n);drawCards();advanceCards();}};
  window.playCards=function(){const picked=game.hands[0].filter(c=>selected.has(c.id)),err=game.play(0,picked);if(err){notify(err);return;}announcePlay(0);selected.clear();game.hint=null;drawCards();advanceCards();};
  window.passCards=function(){const err=game.pass(0);if(err){notify(err);return;}say(0,'pass');selected.clear();game.hint=null;drawCards();advanceCards();};
  const hintNames={single:'单张',pair:'对子',triple:'三张',three1:'三带一',three2:'三带对',
    straight:'顺子',pairs:'连对',plane:'飞机',plane1:'飞机带单',plane2:'飞机带对',
    four2:'四带二',four22:'四带两对',bomb:'炸弹',rocket:'王炸'};
  function hintText(g){
    const {options,index}=g.hint,m=options[index];
    const count=(index+1)+'/'+options.length+' ';
    if(!m.cards)return count+'建议不出 · '+(m.reason||(g.landlord!==0&&g.lastPlayer!==g.landlord?'让队友':'保留牌力'));
    const label=count+hintNames[m.rule.type];
    if(m.cards.length===g.hands[0].length)return label+' · 直接出完';
    if(index===0&&m.reason)return label+' · '+m.reason;
    if(m.remainder)return label+' · 剩一手';
    if(m.splitPower)return label+' · 拆炸';
    return label+(index===0?' · 推荐':'');
  }
  window.hintCards=function(){
    if(mode!=='cards'||game.phase!=='play'||game.turn!==0||game.done)return;
    if(!game.hint){
      const options=CardStrategy.hints(game.strategyState(0));
      if(!options.length){notify('没有能出的牌，自动跳过');return;}
      game.hint={options,index:0};
    }else game.hint.index=(game.hint.index+1)%game.hint.options.length;
    const move=game.hint.options[game.hint.index];
    selected=new Set(move.cards?move.cards.map(c=>c.id):[]);
    sound('select');drawCards();
  };
  function advanceCards(){
    if(mode!=='cards'||game.done)return;
    if(game.phase==='redeal'){notify('无人叫地主，重新发牌');schedule(startCards,900);return;}
    if(game.phase==='bid'&&game.bidTurn!==0){schedule(()=>{const p=game.bidTurn;game.autoBid(p);say(p,'bid'+(game.highBidder===p?game.highBid:0));drawCards();advanceCards();},820);}
    else if(game.phase==='play'&&game.turn!==0){schedule(()=>{const p=game.turn,n=game.hands[p].length;game.auto(p);if(game.hands[p].length<n)announcePlay(p);else say(p,p===1?'skip':'pass');drawCards();advanceCards();},840);}
    else if(game.phase==='play'&&game.turn===0&&game.last&&CardGame.candidates(game.hands[0],game.last).length===0){
      const current=game, target=game.last;
      notify('没有能出的牌，自动跳过');
      schedule(()=>{
        if(game!==current||game.done||game.phase!=='play'||game.turn!==0||game.last!==target)return;
        passCards();
      },650);
    }
  }
  function drawCards(){const g=game,bid=g.phase==='bid', opening=g.phase==='play'&&!g.lastCards&&!g.done;
    const status=g.hint?hintText(g):opening?(g.landlord===0?'你是地主 · 请先出牌':names[g.landlord]+'是地主 · 先出牌'):bid?(g.bidTurn===0?'轮到你叫地主':names[g.bidTurn]+'正在叫地主'):g.done?'本局结束':g.turn===0?'轮到你出牌':names[g.turn]+'正在思考';
    let actions='';if(bid&&g.bidTurn===0){actions=button('不叫','bid(0)')+[1,2,3].filter(n=>n>g.highBid).map(n=>button(n+' 分',`bid(${n})`,'primary')).join('');}
    if(g.phase==='play'&&g.turn===0&&!g.done){
      const pass=g.hint&&!g.hint.options[g.hint.index].cards;
      actions=button('不出','passCards()',pass?'primary':'')+button(g.hint&&g.hint.options.length>1?'换一手':'提示','hintCards()')+button('出牌','playCards()',pass?'':'primary');
    }
    const sub=p=>(g.landlord===p?'地主':'农民')+' · '+g.hands[p].length+' 张';
    const last=g.lastCards&&g.last?g.lastCards.map(c=>card(c)).join(''):'';
    const bottom=g.phase==='play'?g.bottom.map(c=>card(c)).join(''):'<div class="backcard"></div>'.repeat(3);
    const won=g.done&&(g.winner===0||((g.winner!==g.landlord)&&(g.landlord!==0)));
    const hand=g.hands[0].slice().reverse(),dealing=animateDeal;animateDeal=false;
    const clock=watch(!g.done&&bid&&g.bidTurn===0?'bid':!g.done&&g.phase==='play'&&g.turn===0?'play':'');
    const overlap=(n,width,available)=>Math.min(0,(available-width)/Math.max(1,n-1)-width)+'vw';
    app.innerHTML=`<div class="scene cards-scene">${top('欢乐斗地主',g.highBid?'底分 '+g.highBid+' · '+g.multiplier+' 倍':'叫地主')}${seat(1,'left',bid?(g.messages[1]||'等待叫分'):sub(1),(bid?g.bidTurn:g.turn)===1)}${seat(2,'right',bid?(g.messages[2]||'等待叫分'):sub(2),(bid?g.bidTurn:g.turn)===2)}${seat(0,'me',bid?(g.messages[0]||'等待叫分'):sub(0),(bid?g.bidTurn:g.turn)===0)}<div class="opponent-cards cards-left"><i class="backcard"></i><i class="backcard"></i></div><div class="opponent-cards cards-right"><i class="backcard"></i><i class="backcard"></i></div><div class="bottom-cards">${bottom}</div><div class="center-area"><div class="center-message">${status}${clock}</div>
      ${last?`<div class="played-by from-${['me','left','right'][g.lastPlayer]}">
        <span class="play-owner">${names[g.lastPlayer]}出牌</span>
        <div class="play-row${g.lastCards.length>9?' crowded':''}" style="--overlap:${overlap(g.lastCards.length,5.9,g.lastPlayer===0?62:53)}">${last}</div>
      </div>`:''}</div><div class="actions">${actions}</div><div class="hand cards-hand ${dealing?'dealing':''}" style="--overlap:${overlap(hand.length,8.2,85)};--pv:${overlap(hand.length,12.5,96)}">${hand.map((c,i,a)=>card(c,true,i,a.length)).join('')}</div>${g.done?finish(won?'恭喜获胜！':'再接再厉',names[g.winner]+'先出完牌 · '+summary(g),'startCards()'):''}</div>`;
  }
  const chars=['一','二','三','四','五','六','七','八','九'];
  function tileParts(t){if(t<9)return [chars[t],'万','red'];if(t<18)return [chars[t-9],'筒',''];if(t<27)return [chars[t-18],'条','green'];return [['东','南','西','北','中','發','白'][t-27],'',t===31?'red':t===32?'green':''];}
  function tileFace(t){return `<img class="tile-face" draggable="false" src="tiles/${t}.svg" alt="">`;}
  function tile(t,mini=false,index=-1){const [a,b,color]=tileParts(t),face=tileFace(t);if(mini)return `<div aria-label="${a}${b}" class="mini-tile ${color}">${face}</div>`;return `<button aria-label="${a}${b}" class="tile ${color} ${selectedTile===index||exchangeSet.has(index)?'selected':''} ${game.variant&&game.bans[0]===Math.floor(t/9)?'missing-suit':''}" onclick="chooseTile(${index})">${face}</button>`;}
  function tileName(t){const [a,b]=tileParts(t);return a+b;}
  const variants={
    basic:['基础麻将','136 张 · 万筒条和字牌','可吃碰杠，首家胡牌结算',32],
    battle:['血战到底','川麻 · 108 张 · 定缺','胡牌离场，打到三家胡牌',8],
    flow:['血流成河','川麻 · 108 张 · 定缺','胡后锁定听口，可重复胡牌',13]
  };
  const suits=['万','筒','条'];
  let pickVariant='basic',pickLevel=3,exchangeOn=true,exchangeSet=new Set();
  function scRules(g){
    return '川麻 · '+variants[g.variant][0]+'。只用万筒条共 108 张。'+
      (g.exchangeEnabled?'先选三张同门牌，四人按同一随机方向交换。':'')+
      '定缺后有缺门牌就必须先打，缺门不能碰、杠或胡。只碰杠，不吃牌。支持七对和一炮多响。'+
      (g.flow?'胡牌后锁定手牌，自动摸打、自摸，可再次接炮，不再碰杠。牌墙摸完结束。':'胡牌者离场，其余人继续，三家胡牌或牌墙摸完结束。')+
      '简化计分，自摸向每位在局对手收 1 分，点炮者向每位胡家付 1 分。不计番、杠分、查花猪和查大叫。首胡者下局坐庄，首次一炮多响由点炮者坐庄，流局连庄。';
  }
  window.mahjongSetup=function(){
    pickLevel=readLevel('mahjong');
    try{
      const v=localStorage.getItem('mahjong.variant');
      pickVariant=Object.keys(variants).includes(v)?v:'basic';
      exchangeOn=localStorage.getItem('mahjong.exchange')!=='off';
    }catch(_){}
    const d=document.createElement('div');
    d.className='info-modal setup-overlay';app.appendChild(d);
    drawSetup();
  };
  function drawSetup(){
    const d=document.querySelector('.setup-overlay');
    if(!d)return;
    const tabs=Object.keys(variants).map(k=>{
      const [name,sub,desc,t]=variants[k];
      return `<button class="variant ${pickVariant===k?'chosen':''}" aria-pressed="${k===pickVariant}" onclick="changeSetup('${k}')"><img alt="" src="tiles/${t}.svg"><span><b>${name}</b><small>${sub}</small><small>${desc}</small></span></button>`;
    }).join('');
    const count=pickVariant==='basic'?'下家可吃，点炮付 3 分，自摸每家付 1 分。':'川麻不吃牌，可一炮多响，每份 1 分。';
    d.innerHTML=`<div class="info-box setup-box">
      <div class="ledger-head"><span></span><h2>麻将玩法</h2><button aria-label="关闭" onclick="this.closest('.setup-overlay').remove()">×</button></div>
      <div class="variant-list">${tabs}</div>
      <div class="setup-option"><span>${count}</span>${pickVariant==='basic'?'':`<button class="exchange-switch ${exchangeOn?'enabled':''}" aria-pressed="${exchangeOn}" onclick="changeSetup('exchange')">换三张　${exchangeOn?'开':'关'}</button>`}</div>
      <div class="setup-difficulty"><b>难度</b>${levels.map((v,i)=>`<button class="${i===pickLevel?'active':''}" onclick="changeSetup(${i})">${v}</button>`).join('')}</div>
      <div class="dialog-actions">${button('开始游戏','beginTable()','primary')}</div></div>`;
  }
  window.changeSetup=function(k){
    if(typeof k==='number')pickLevel=k;
    else if(k==='exchange')exchangeOn=!exchangeOn;
    else if(Object.keys(variants).includes(k))pickVariant=k;
    drawSetup();
  };
  window.beginTable=function(){
    try{
      localStorage.setItem('mahjong.variant',pickVariant);
      localStorage.setItem('mahjong.exchange',exchangeOn?'on':'off');
      localStorage.setItem('level.mahjong',String(pickLevel));
    }catch(_){}
    startMahjong(true);
  };
  window.startMahjong=function(fresh=false){
    const replay=!fresh&&mode==='mahjong'&&game&&game.done;
    const dealer=replay?game.nextDealer():undefined;
    const variant=replay?game.variant||'basic':pickVariant;
    const level=replay?game.level:fresh?pickLevel:readLevel('mahjong');
    const swap=replay?game.exchangeEnabled:exchangeOn;
    epoch++;mode='mahjong';meldPause=false;mahVoiceUntil=0;scene();
    game=variant==='basic'?new MahjongGame.Mahjong(level,names,dealer):
      new MahjongGame.Sichuan(level,names,dealer,variant,swap);
    game.onSound=mahjongCue;selectedTile=-1;exchangeSet.clear();animateDeal=true;resultPlayed=false;
    if(game.done&&game.winner!=null)mahjongCue(game.winner,'zimo');
    sound('rattle');drawMahjong();advanceMahjong();
  };
  window.autoExchange=function(){
    if(game.phase!=='exchange')return;
    exchangeSet=new Set(game.suggest(0));drawMahjong();
  };
  window.swapThree=function(){
    if(!game.exchange([...exchangeSet])){notify('请选三张同花色的牌');return;}
    watch('');exchangeSet.clear();sound('rattle');drawMahjong();
  };
  window.pickMissing=function(s){
    if(!game.declare(s))return;
    sound('select');watch('');drawMahjong();advanceMahjong();
  };
  function selectExchange(i){
    const h=game.hands[0];
    if(exchangeSet.has(i))exchangeSet.delete(i);
    else{
      if(exchangeSet.size>=3){notify('已选三张，再点已选牌可取消');return;}
      if(exchangeSet.size&&Math.floor(h[i]/9)!==Math.floor(h[[...exchangeSet][0]]/9)){notify('换三张要选同一花色');return;}
      exchangeSet.add(i);
    }
    sound('select');drawMahjong();
  }
  window.openTableLog=function(){
    const g=game;
    if(!g||!g.variant)return;
    const rows=g.events.map((e,i)=>`<div class="hu-line"><small>${i+1}</small>${tile(e.tile,true)}<span>${names[e.p]}${e.self?'自摸':'胡牌 · '+names[e.payer]+'点炮'}</span><b>+${e.amount}</b></div>`).reverse().join('');
    const points=g.scores.map((v,i)=>`<div class="${i?'':'mine'}"><span>${names[i]} · 胡${g.wins[i]}</span><b class="${tone(v)}">${signed(v)}</b></div>`).join('');
    const d=document.createElement('div');d.className='info-modal hu-log';
    d.innerHTML=`<div class="info-box"><div class="ledger-head"><span></span><h2>${variants[g.variant][0]} · 本局明细</h2><button aria-label="关闭" onclick="this.closest('.hu-log').remove()">×</button></div><div class="round-scores">${points}</div><div class="hu-list">${rows||'还没有人胡牌'}</div><div class="dialog-actions">${button('返回牌桌',"this.closest('.hu-log').remove()",'primary')}</div></div>`;
    app.appendChild(d);
  };
  function phaseText(g){
    if(g.tileHint){
      const {choices,index}=g.tileHint,m=choices[index];
      const why=m.gang?(m.gang.type==='concealed'?'暗杠':'补杠')+tileName(m.t):
        '打'+tileName(m.t)+' · '+(m.loss?'会点炮':m.d===0?(m.outs?'听'+m.draws.length+'种'+m.outs+'张':'无活张'):
          g.variant&&g.forced(0)?'先清定缺':m.d+'向听 '+m.outs+'张');
      return (index+1)+'/'+choices.length+' '+why;
    }
    if(g.phase==='exchange')return '换三张 · 请选择同一花色 '+exchangeSet.size+'/3';
    if(g.phase==='missing')return '请选择定缺花色';
    if(g.phase==='resume')return g.message+' · '+(g.flow?'继续摸牌':'继续血战');
    if(g.phase==='forced')return names[g.turn]+'已胡 · 自动摸打';
    if(g.turn===0&&g.phase==='discard'&&g.variant&&g.forced(0))return '定缺'+suits[g.bans[0]]+' · 请先打'+suits[g.bans[0]]+'牌';
    return '';
  }
  function phasePanel(g){
    if(g.phase!=='exchange'&&g.phase!=='missing')return '';
    if(g.phase==='exchange')return `<div class="sc-guide"><b>换三张</b>点选三张同花色的牌，再点一次可取消<br>换牌方向由本局随机决定</div>`;
    const tiles=g.received.map(t=>tile(t,true)).join('');
    const counts=suits.map((s,i)=>s+' '+g.group(0,i).length+' 张').join('　');
    return `<div class="sc-guide">${tiles?`<div class="swap-received">从${names[(4-g.direction)%4]}换入 ${tiles}</div>`:''}<b>${counts}</b>选定一门优先打完，不能再用这门牌胡牌</div>`;
  }
  function huAvailable(g){return g.variant?g.canWin(0):MahjongGame.isWin(g.hands[0],g.melds[0].length);}
  function roundInfo(g){
    if(g.variant)return variants[g.variant][0]+' · '+(g.events.length?'胡 '+g.wins[0]+' 次':'流局');
    if(g.winner==null)return '基础 · 流局';
    if(g.winner===0)return '基础 · '+(g.scores[1]===-1?'自摸':names[g.lastFrom]+'点炮');
    return '基础 · '+(g.scores[0]===-3?'我点炮':names[g.winner]+(g.scores[0]===-1?'自摸':'胡牌'));
  }
  window.hintTile=function(){
    const g=game;
    if(mode!=='mahjong'||g.done||g.phase!=='discard'||g.turn!==0)return;
    if(huAvailable(g)){notify('已经可以自摸胡牌');return;}
    if(!g.tileHint){
      const {choices}=g.advise(0,undefined,true);
      const gangs=g.selfGangs(0);
      const gang=gangs.length&&MahjongStrategy.selfGang(g.hands[0],g.view(0,4),gangs);
      if(gang)choices.unshift({t:gang.t,gang});
      g.tileHint={choices,index:0};
    }else g.tileHint.index=(g.tileHint.index+1)%g.tileHint.choices.length;
    const m=g.tileHint.choices[g.tileHint.index];
    selectedTile=m.gang?-1:g.hands[0].indexOf(m.t);
    sound('select');drawMahjong();
  };
  window.chooseTile=function(i){
    if(game.phase==='exchange'){selectExchange(i);return;}
    if(game.turn!==0||game.phase!=='discard'||game.done)return;if(!Number.isInteger(i)||i<0||i>=game.hands[0].length)return;
    if(game.variant&&!game.allowed(0,game.hands[0][i])){notify('请先打完'+suits[game.bans[0]]+'牌');return;}
    if(selectedTile===i){discardTile();return;}
    selectedTile=i;sound('select');
    if(game.tileHint){game.tileHint=null;drawMahjong();return;}
    if(app.querySelectorAll){
      app.querySelectorAll('.mah-hand .tile').forEach((el,j)=>{el.classList.toggle('selected',j===i);el.setAttribute('aria-pressed',String(j===i));});
    }else drawMahjong();};
  window.discardTile=function(){if(selectedTile<0){notify('请先选择一张牌');return;}const t=game.hands[0][selectedTile];game.tileHint=null;selectedTile=-1;watch('');game.discard(0,t);drawMahjong();advanceMahjong();};
  window.claim=function(i){watch('');game.respond(i);selectedTile=-1;drawMahjong();advanceMahjong();};
  window.winMahjong=function(){if(game.selfWin()){watch('');selectedTile=-1;drawMahjong();advanceMahjong();}else notify('当前牌型还不能胡牌');};
  window.gangSelf=function(i){const opts=game.selfGangs(0);if(opts[i]){watch('');game.tileHint=null;game.selfGang(0,opts[i]);selectedTile=-1;drawMahjong();advanceMahjong();}};
  window.countTiles=function(){
    if(mode!=='mahjong'||game.done||game.phase!=='discard'||game.turn!==0)return;
    const hand=game.hands[0],win=huAvailable(game);
    const {best,picked,live,hits}=game.advise(0,hand[selectedTile]);
    const title=win?'可以自摸胡牌':selectedTile>=0?'试打'+tileName(picked.t):'建议打'+tileName(best.t);
    const state=picked.d===0?'听牌':picked.d+' 向听';
    const exposed=names.filter((_,p)=>picked.mask&(1<<p)).join('、');
    const info=win?'手牌已经可以胡牌，无需再打。':exposed?exposed+'已胡过这张，再打会点炮':
      picked.d===0&&!picked.outs?'听口已无未见牌，建议改听':
      state+' · '+(picked.d===0?'可胡':'有效进张')+' '+picked.draws.length+' 种，共 '+picked.outs+' 张';
    const cells=live.slice(0,game.variant?27:34).map((n,t)=>{
      const useful=!win&&picked.draws.includes(t);
      return `<div class="stock-cell ${!n?'empty':useful?'useful':''} ${hits[t]?'known-wait':''}" aria-label="${tileName(t)}未见${n}张">${tile(t,true)}<strong>${n}</strong></div>`;
    }).join('');
    const d=document.createElement('div');d.className='info-modal';
    d.innerHTML=`<div class="info-box stock-box"><h2>算牌 · ${title}</h2><p>${info}</p>
      <div class="stock-grid">${cells}</div>
      <p class="stock-note">未见张数含对手暗牌。${win?'':picked.d===0?'金色为可胡牌。':'金色为有效进张。'}${hits.some(Boolean)?'红框为对手已胡过的牌。':''}</p>
      <div class="dialog-actions">${!win&&hand[selectedTile]!==best.t?`<button class="gold" onclick="markTile(${hand.indexOf(best.t)},this)">${selectedTile<0?'选中':'改选'}${tileName(best.t)}</button>`:''}
      <button class="gold primary" onclick="this.closest('.info-modal').remove()">返回牌桌</button></div></div>`;
    app.appendChild(d);
  };
  window.markTile=function(i,el){
    el.closest('.info-modal').remove();
    if(i!==selectedTile&&i>=0)chooseTile(i);
  };
  function advanceMahjong(){
    const melded=meldPause;meldPause=false;
    if(mode!=='mahjong'||game.done||['exchange','missing','claim'].includes(game.phase))return;
    if(game.turn===0&&game.phase==='discard')return;
    const pause=game.phase==='resume'?1550:game.variant&&game.absent(0)?330:
      game.phase==='forced'?450:game.lastFrom===undefined?1500:melded?1460:830;
    // A discard and up to three wins can arrive in one rules step. Keep
    // automated play in time with the speech queue, even after elimination.
    const delay=effectsOn&&voiceOn?Math.max(pause,mahVoiceUntil-Date.now()):pause;
    schedule(()=>{game.auto();drawMahjong();advanceMahjong();},delay);
  }
  function drawMahjong(){const g=game;let actions='';
    if(g.phase==='exchange')actions=button('推荐','autoExchange()')+button('换三张','swapThree()','primary');
    else if(g.phase==='missing'){
      const recommended=g.weak(0);
      actions=suits.map((name,i)=>button('缺'+name,`pickMissing(${i})`,recommended===i?'primary':'')).join('');
    }
    else if(!g.done&&g.phase==='claim'){actions=g.options().map((o,i)=>button(o.type==='hu'?'胡':o.type==='peng'?'碰':o.type==='gang'?'杠':'吃 '+o.seq.map(tileName).join(''),`claim(${i})`,'primary')).join('')+button('过','claim(-1)');}
    else if(!g.done&&g.turn===0&&g.phase==='discard'){
      const win=huAvailable(g);
      if(win)actions+=button('自摸胡','winMahjong()','primary');
      g.selfGangs(0).forEach((o,i)=>actions+=button((o.type==='concealed'?'暗杠':'补杠')+tileName(o.t),`gangSelf(${i})`));
      if(!win)actions+=button(g.tileHint&&g.tileHint.choices.length>1?'换一张':'提示','hintTile()');
      actions+=button('算牌','countTiles()')+button('出牌','discardTile()','primary');
    }
    const player=p=>g.variant&&g.bans[p]>=0?
      (g.wins[p]?(g.flow?'胡 '+g.wins[p]+' 次':'已胡')+' · '+signed(g.scores[p]):'缺'+suits[g.bans[p]]+' · '+g.hands[p].length+' 张'):
      `${g.wind(p)}家 · ${g.hands[p].length} 张`;
    const clock=watch(['exchange','missing'].includes(g.phase)?g.phase:!g.done&&g.phase==='claim'?'claim':!g.done&&g.phase==='discard'&&g.turn===0?'discard':'');
    const longest=Math.max(...g.discards.map(p=>p.length));
    const dw=longest<=7?3.7:longest<=16?3.22:longest<=22?2.36:longest<=33?2.13:1.65;
    const dh=Math.min(dw*2.38,15.45/Math.max(1,Math.ceil(longest/Math.floor(26.4/dw))));
    const pw=longest<=6?5.4:longest<=24?4.25:3.2;
    const ph=15.05/Math.max(1,Math.ceil(longest/Math.floor(34.8/pw)));
    const discards=[2,1,3,0].map(p=>{const pile=g.discards[p];return `<div class="discard-pile pile-${p}${g.lastFrom===p&&g.lastTile===pile[pile.length-1]?' last-discard':''}" aria-label="${names[p]}的弃牌">${pile.length?`<span class="discard-label">${names[p]}</span><div class="discard-tiles">${pile.map(t=>tile(t,true)).join('')}</div>`:''}</div>`;}).join('');
    const melds=g.melds[0].map(m=>`<div class="meld">${m.tiles.map(t=>tile(t,true)).join('')}</div>`).join('');
    const next=g.done?g.nextDealer():g.dealer;
    const dealerLine=g.done?' · 下局'+(next===0?'你':names[next])+(next===g.dealer?'连庄':'坐庄'):'';
    const title=g.variant?(g.events.length?variants[g.variant][0]+' · 结算':'本局流局'):g.winner===0?'恭喜胡牌！':g.winner?names[g.winner]+'胡牌':'本局流局';
    const result=g.done?finish(title,(g.variant?g.message:roundInfo(g))+dealerLine,'startMahjong()'):'';
    const opponentMelds=[1,2,3].map(p=>`<div class="opponent-meld m${p}">${g.melds[p].map(m=>`<div class="meld">${m.tiles.map(t=>tile(t,true)).join('')}</div>`).join('')}</div>`);
    const backs=p=>`<div class="tile-backs backs-${p}">${'<i></i>'.repeat(g.hands[p].length)}</div>`;
    const status=phaseText(g)||(g.done?g.message:g.phase==='claim'?names[g.lastFrom]+'打出'+tileName(g.lastTile)+' · 请选择':g.turn===0?(g.lastFrom===undefined?'你坐庄 · 轮到你出牌':'轮到你出牌'):g.lastFrom===undefined?g.message:'轮到'+names[g.turn]+'出牌');
    const active=['exchange','missing','claim'].includes(g.phase)?0:g.phase==='resume'?-1:g.turn,dealing=animateDeal;animateDeal=false;
    app.innerHTML=`<div class="scene mahjong-scene">${top(g.variant?variants[g.variant][0]:'基础麻将','剩余 '+g.wall.length+' 张')}${phasePanel(g)}${seat(1,'right',player(1),active===1)}${seat(2,'top',player(2),active===2)}${seat(3,'left',player(3),active===3)}${seat(0,'me',player(0),active===0)}${backs(1)}${backs(3)}<div class="north-row">${backs(2)}${opponentMelds[1]}</div><div class="discard-area" style="--dw:${dw}vw;--dh:${dh}vh;--count:${longest};--pw:${pw}vw;--ph:${ph}vh">${discards}</div>${opponentMelds[0]}${opponentMelds[2]}<div class="mah-status">${status}${clock}</div><div class="melds">${melds}</div><div class="actions mah-actions">${actions}</div><div class="hand mah-hand ${dealing?'dealing':''}">${g.hands[0].map((t,i)=>tile(t,false,i)).join('')}</div>${result}</div>`;
  }
  goHome();
})();

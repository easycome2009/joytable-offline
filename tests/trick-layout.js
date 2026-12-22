// Optional visual check: node tests/trick-layout.js [path-to-Chromium]
const {chromium}=require('playwright'),assert=require('assert'),path=require('path');
const {pathToFileURL}=require('url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.argv[2]});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href);
    await page.evaluate(()=>{
      window.pausePrompts(true);
      let seed=5389;
      Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
      const Base=CardGame.Landlord;
      CardGame.Landlord=class extends Base{
        constructor(){
          super(3);
          const {seat,count}=window.testDeal;
          this.phase='play';this.turn=seat===0?1:0;this.highBid=2;this.landlord=2;
          this.lastPlayer=seat;
          const deck=this.hands.flat().concat(this.bottom);
          const pull=r=>deck.splice(deck.findIndex(c=>c.r===r),1)[0];
          const ranks=count===20?[3,3,3,4,4,4,5,5,5,6,6,6,7,7,8,8,9,9,10,10]:
            count===12?Array.from({length:12},(_,i)=>i+3):[10,10,10,7,7].slice(0,count);
          this.lastCards=ranks.map(pull);
          this.last=CardGame.classify(this.lastCards);
          this.played=this.lastCards.slice();
          const mine=count===5?[12,12,12,4,4].map(pull):[];
          mine.push(...deck.splice(0,12-mine.length));
          this.bottom=deck.slice(-3);
          this.hands=[mine.sort((a,b)=>a.r-b.r),deck.slice(0,9),deck.slice(9,22)];
        }
      };
    });
    let n=0;
    for(const [width,height] of [[1280,800],[800,1280],[1920,1200],[1280,720]]){
      await page.setViewportSize({width,height});
      for(const seat of [0,1,2])for(const count of [1,2,5,12,20]){
        const issues=await page.evaluate(deal=>{
          document.getElementById('toast').style.display='none';
          window.testDeal=deal;startCards();
          document.querySelector('.cards-hand').classList.remove('dealing');
          const box=s=>document.querySelector(s).getBoundingClientRect();
          const row=box('.play-row'),tag=box('.play-owner'),{seat,count}=deal;
          const errors=[];
          const cx=(row.left+row.right)/2/innerWidth;
          if(seat===1?cx>=.49:seat===2?cx<=.51:Math.abs(cx-.5)>.01)errors.push('seat '+cx);
          if(!document.querySelector('.play-owner').textContent.includes(['我','小晴','阿杰'][seat]))errors.push('owner');
          if(document.querySelectorAll('.play-row .card').length!==count)errors.push('count');
          for(const s of ['.center-message','.cards-left','.cards-right','.actions','.cards-hand','.bottom-cards']){
            const other=box(s);
            for(const r of [row,tag])if(r.left<other.right&&r.right>other.left&&r.top<other.bottom&&r.bottom>other.top)
              errors.push([s,r.toJSON(),other.toJSON()]);
          }
          return errors;
        },{seat,count});
        if(width<=1280&&height!==720&&(count===5||count===20)&&process.env.PREVIEW){
          await page.screenshot({path:path.join(process.env.PREVIEW,'seat-'+width+'-'+seat+'-'+count+'.jpg'),quality:87});
        }
        assert(!issues.length,JSON.stringify({width,height,seat,count,issues}));n++;
      }
    }
    console.log('PASS:',n,'seat, orientation and trick-size checks');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

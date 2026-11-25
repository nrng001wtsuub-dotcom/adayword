/* 매일 단어 — 앱 코드
   단어·문제 데이터는 data/ 폴더의 JSON 파일에 있어요. 콘텐츠를 늘릴 때는 그 파일만 고치면 돼요. */
(async()=>{
const DAY=864e5,KEY='maeil-danbi-v1';
/* 고민 시간 기준(ms): [빠름, 느림] — 빠르면 주기를 늘리고, 느릴수록 줄임 */
const SPD={"kana": [3000, 8000], "w": [5000, 12000], "c": [10000, 25000]};
const LV={"jp": [["가나", "히라가나 · 가타카나"], ["N5", "인사 · 기초 단어 · 조사"], ["N4", "일상 표현 · 기초 문법"], ["N3", "최종 목표"]], "en": [["기초 회복", "기본 단어 · 시제 · 전치사"], ["토익 600~700", "비즈니스 기본 어휘 · Part 5"], ["토익 800", "동사 어법 · 관계사 · Part 6·7"], ["토익 900+", "고난도 어휘 · 도치 · 추론"]]};
const load=f=>fetch("data/"+f,{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error(f);return r.json()});
let JP,EN,TO;
try{[JP,EN,TO]=await Promise.all([load("jp.json"),load("en.json"),load("toeic.json")])}
catch(e){document.getElementById("main").innerHTML='<div class="empty"><h2>데이터를 불러오지 못했어요</h2><p>인터넷 연결을 확인하고 다시 열어 주세요.</p></div>';return}
const JW=JP.words,JQ=JP.questions,EW=EN.words,EQ=Object.assign({},EN.questions,TO.questions);

/* ---------- 데이터 조립 ---------- */
const W=[],Q=[];
const H=JP.kana.hiragana,K=JP.kana.katakana,R=JP.kana.romaji;
[...H].forEach((c,i)=>W.push({id:"h"+i,lang:"jp",lv:0,w:c,r:"히라가나",m:R[i],kana:1}));
[...K].forEach((c,i)=>W.push({id:"k"+i,lang:"jp",lv:0,w:c,r:"가타카나",m:R[i],kana:1}));
for(const [lang,src] of [["jp",JW],["en",EW]])for(const lv in src)src[lv].forEach((a,i)=>W.push({id:lang+lv+"-"+i,lang,lv:+lv,w:a[0],r:a[1],m:a[2],ex:a[3],exm:a[4]}));
for(const [lang,src] of [["jp",JQ],["en",EQ]])for(const lv in src)src[lv].forEach((q,i)=>Q.push({id:"q"+lang+lv+"-"+i,lang,lv:+lv,...q}));

/* ---------- 저장 ---------- */
const DEF=()=>({lang:"jp",srs:{},un:{jp:0,en:0},my:[],days:[],today:{d:"",n:0},memo:{},notes:[],done:{}});
let S=DEF();
try{const t=localStorage.getItem(KEY);if(t)S=Object.assign(DEF(),JSON.parse(t))}catch(e){}
function migrate(){for(const id in S.srs){const s=S.srs[id];if(s.ivl==null){s.ivl=[0,1,2,4,8,16][s.b||0];s.ef=2.5;delete s.b}if(s.n==null)s.n=0;if(s.c==null)s.c=0}}
migrate();
if(!S.v||S.v<2){
  /* 진단 결과 반영: 영어는 토익 600~700부터. 기초 회복은 익힌 것으로 두고 '다시 배우기'로 되돌릴 수 있음 */
  if(S.un.en<1){const t=Date.now();W.filter(x=>x.lang==="en"&&x.lv===0).map(x=>x.id).concat(Q.filter(x=>x.lang==="en"&&x.lv===0).map(x=>x.id)).forEach(id=>{if(!S.srs[id])S.srs[id]={ivl:7,ef:2.5,n:0,c:0,due:t+7*864e5}});S.un.en=1}
  S.v=2;
}
if(S.v<3){
  /* 가나를 '이미 알아요'로 넘긴 경우, 새로 추가된 가나도 같이 넘김 */
  const old=[...Array(25).keys()].map(i=>"h"+i).concat([...Array(15).keys()].map(i=>"k"+i));
  if(old.every(id=>S.srs[id]&&!S.srs[id].n&&!S.srs[id].la)){const t=Date.now();W.filter(x=>x.kana&&!S.srs[x.id]).forEach(x=>{S.srs[x.id]={ivl:7,ef:2.5,n:0,c:0,due:t+7*864e5}})}
  S.v=3;
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
/* 백업 코드 불러오기: 덮어쓰지 않고 합치기(더 많이 푼 기록 우선) */
function mergeState(d){
  for(const id in d.srs){const a=S.srs[id],b=d.srs[id];if(!a||(b.n||0)>(a.n||0)||((b.n||0)===(a.n||0)&&(b.ivl||0)>(a.ivl||0)))S.srs[id]=b}
  S.days=[...new Set((S.days||[]).concat(d.days||[]))].sort();
  const myIds=new Set(S.my.map(x=>x.id));(d.my||[]).forEach(x=>{if(!myIds.has(x.id))S.my.push(x)});
  S.memo=Object.assign({},d.memo||{},S.memo);
  const nk=new Set(S.notes.map(n=>n.d+n.w+n.text));(d.notes||[]).forEach(n=>{if(!nk.has(n.d+n.w+n.text))S.notes.push(n)});
  const tl=S.tlog||[],tk=new Set(tl.map(x=>x.d+x.s+"/"+x.m));S.tlog=tl.concat((d.tlog||[]).filter(x=>!tk.has(x.d+x.s+"/"+x.m))).sort((a,b)=>a.d<b.d?-1:1).slice(-50);
  for(const l of ["jp","en"])S.un[l]=Math.max(S.un[l]||0,(d.un||{})[l]||0);
  S.done=Object.assign({},d.done||{},S.done);
  S.v=Math.max(S.v||0,d.v||0);S.restoreSkip=1;
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=d=>d.toLocaleDateString("sv");
const now=()=>Date.now();
const todayStr=()=>fmt(new Date());
const isToday=t=>!!t&&fmt(new Date(t))===todayStr();
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const LNAME={jp:"일본어",en:"영어"};

const mine=lang=>S.my.filter(x=>x.lang===lang).map(x=>({...x,lv:-1,mine:1}));
const items=lang=>W.filter(x=>x.lang===lang&&x.lv<=S.un[lang]).concat(mine(lang));
const qsOf=lang=>Q.filter(x=>x.lang===lang&&x.lv<=S.un[lang]);
const lvName=x=>x.mine?"내 단어":LV[x.lang][x.lv][0];

function mastery(lang,lv){
  const ids=W.filter(x=>x.lang===lang&&x.lv===lv).map(x=>x.id).concat(Q.filter(x=>x.lang===lang&&x.lv===lv).map(x=>x.id));
  return{total:ids.length,m:ids.filter(id=>(S.srs[id]?.ivl||0)>=2).length};
}
function streak(){
  const set=new Set(S.days),d=new Date();let n=0;
  if(!set.has(fmt(d)))d.setDate(d.getDate()-1);
  while(set.has(fmt(d))){n++;d.setDate(d.getDate()-1)}
  return n;
}
const todayN=()=>S.today.d===todayStr()?S.today.n:0;
function markDay(){const d=todayStr();if(!S.days.includes(d))S.days.push(d);if(S.days.length>400)S.days=S.days.slice(-400)}

/* 오늘 익혔지만 아직 한 번도 떠올려 보지 않은 단어 */
const learnedToday=x=>{const s=S.srs[x.id];return!!s&&s.n===0&&isToday(s.la)};
/* 복습할 때가 된 것: 하루 단위 주기는 그날 안에 언제든, 4시간 주기는 시간이 지나면 */
function dueList(list){
  const t=now(),eod=new Date();eod.setHours(23,59,59,999);
  return list.filter(x=>{const s=S.srs[x.id];if(!s||learnedToday(x))return false;return s.ivl>=1?s.due<=eod.getTime():s.due<=t});
}
const freshList=lang=>shuffle(items(lang).filter(x=>!S.srs[x.id])).sort((a,b)=>a.lv-b.lv);

/* ---------- 복습 주기 ---------- */
const kindOf=id=>id.startsWith("q")?"c":/^[hk]\d/.test(id)?"kana":"w";
/* q: 0 몰랐음/오답, 1 애매함·오래 고민, 2 알았음/정답 · ms: 고민 시간 */
function grade(id,q,ms,lim){
  const s=S.srs[id]||{ivl:0,ef:2.5,n:0,c:0};
  if(ms!=null&&ms>(lim?Math.max(60000,lim*2.5):60000))ms=null;
  const [f,sl]=lim?[lim*.6,lim]:SPD[kindOf(id)];
  const tf=ms==null?1:ms<=f?1.3:ms<=sl?1:Math.max(.5,sl/ms);
  s.n++;
  if(q===0){
    s.ef=Math.max(1.3,s.ef-.2);s.ivl=0;s.lapse=(s.lapse||0)+1;s.due=now()+4*36e5;
  }else{
    s.c+=q===2?1:.5;
    const acc=s.c/s.n,accF=s.n>=3&&acc>=.9?1.25:s.n>=3&&acc<.6?.7:1;
    let ivl;
    if(s.n===1&&s.la){ivl=1} // 새로 익힌 단어는 자고 난 다음 날 한 번 더 확인
    else if(q===1){
      s.ef=Math.max(1.3,s.ef-.1);
      ivl=Math.max(1,(s.ivl<1?1:s.ivl*.5)*(.95+Math.random()*.1));
    }else{
      s.ef=Math.min(3,Math.max(1.3,s.ef+(tf>1?.1:tf<1?-.05:0)));
      ivl=Math.max(7,(s.ivl<7?7:s.ivl*s.ef)*tf*accF*(.9+Math.random()*.2));
    }
    s.ivl=Math.min(180,ivl);
    s.due=now()+s.ivl*DAY;
  }
  S.srs[id]=s;markDay();
  const d=todayStr();S.today=S.today.d===d?{d,n:S.today.n+1}:{d,n:1};
  checkUnlock(S.lang);save();
  return s;
}
function when(s){
  const d=s.due-now();
  if(d<DAY)return`${Math.max(1,Math.round(d/36e5))}시간 뒤`;
  const n=Math.round(d/DAY);
  return n===1?"내일":`${n}일 뒤`;
}
function checkUnlock(lang){
  while(S.un[lang]<3){
    const u=S.un[lang],p=mastery(lang,u);
    if(p.total&&p.m/p.total>=.6){S.un[lang]=u+1;toast(`${LV[lang][u+1][0]} 단계가 열렸어요`)}else break;
  }
}

/* ---------- 토스트·발음 ---------- */
const T=document.getElementById("toast");let tt,undoFn=null;
function toast(msg,undo){
  undoFn=undo||null;
  T.innerHTML=esc(msg)+(undo?'<button data-a="undo">되돌리기</button>':"");
  T.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>T.classList.remove("on"),undo?5000:2600);
}
const say=(text,lang)=>{try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang==="jp"?"ja-JP":"en-US";u.rate=.9;speechSynthesis.speak(u)}catch(e){toast("이 브라우저에서는 발음 듣기가 안 돼요")}};

/* ---------- 문제 만들기 ---------- */
const STEPS=["복습","새 단어","섞어 풀기"];
const MODE={rec:"뜻 떠올리기",rev:"거꾸로 떠올리기",cloze:"예문 빈칸"};
let view="home",ses=null,quiz=null,copyFallback="";

function modeOf(x){
  const s=S.srs[x.id];
  if(x.kana||!s||s.n<2||s.ivl<7)return"rec";
  const m=["rec","rev"];
  if(x.ex&&x.ex.includes(x.w))m.push("cloze","cloze");
  return m[Math.floor(Math.random()*m.length)];
}
function ctxItem(q){return{t:"c",id:q.id,s:q.s,q:q.q,p:q.p,sec:q.sec,tip:q.tip,tr:q.tr,why:q.why,opts:shuffle(q.o.map((o,i)=>({o,ok:i===0,no:i?q.no[i-1]:"",ot:q.ot?q.ot[i]:""})))}}
function wordItem(x,dir){
  const all=W.filter(y=>y.lang===x.lang).concat(mine(x.lang));
  const key=dir==="rev"?"w":"m";
  const others=shuffle(all.filter(y=>y.id!==x.id&&!!y.kana===!!x.kana&&y[key]!==x[key]&&y.m!==x.m));
  const seen=new Set([x[key]]),wrong=[];
  for(const y of others){if(!seen.has(y[key])){seen.add(y[key]);wrong.push(y[key])}if(wrong.length===3)break}
  if(wrong.length<3)return null;
  const s=dir==="rev"?(x.kana?"이 소리에 맞는 글자는?":`${LNAME[x.lang]}로 고르기`):(x.kana?"읽는 법 고르기":"뜻 고르기");
  const q=dir==="rev"?x.m:(x.kana?`「${x.w}」`:x.w);
  return{t:"w",id:x.id,x,s,q,opts:shuffle([{o:x[key],ok:true}].concat(wrong.map(o=>({o,ok:false}))))};
}
const mkQuiz=list=>({list,i:0,pick:null,score:0,wrong:[],info:"",shownAt:now(),t0:now()});

function buildFreeQuiz(){
  const L=S.lang,known=items(L).filter(x=>S.srs[x.id]);
  const due=shuffle(dueList(known)),rest=shuffle(known.filter(x=>!due.includes(x)));
  const ws=due.concat(rest).slice(0,6).map(x=>wordItem(x,modeOf(x)==="rev"?"rev":"rec")).filter(Boolean);
  const qs=qsOf(L),dq=shuffle(dueList(qs)),uq=shuffle(qs.filter(q=>!S.srs[q.id])).sort((a,b)=>a.lv-b.lv),oq=shuffle(qs.filter(q=>S.srs[q.id]&&!dq.includes(q)));
  const cs=dq.concat(uq,oq).slice(0,10-ws.length).map(ctxItem);
  quiz=mkQuiz(shuffle(ws.concat(cs)));
}
function buildToeic(){
  const qs=Q.filter(q=>q.lang==="en"&&q.lv>=1),dq=shuffle(dueList(qs)),uq=shuffle(qs.filter(q=>!S.srs[q.id])),oq=shuffle(qs.filter(q=>S.srs[q.id]&&!dq.includes(q)));
  const part=q=>q.s.startsWith("Part 7")?7:q.s.startsWith("Part 6")?6:5;
  quiz=mkQuiz(dq.concat(uq,oq).slice(0,10).sort((a,b)=>part(a)-part(b)).map(ctxItem));
}
function startSession(){
  const L=S.lang,due=shuffle(dueList(items(L))).slice(0,30);
  ses={lang:L,step:1,t0:now(),cards:due.map(x=>({x,mode:modeOf(x),first:true})),ci:0,flipped:false,shownAt:now(),thinkMs:null,
    learn:freshList(L).slice(0,due.length>25?5:8),li:0,quiz:null,write:[],wtext:[],wfb:"",st:{rev:0,ok:0,nw:0}};
}
function buildMix(){
  const L=S.lang;
  /* 오늘 익힌 단어: 보기 없이 직접 떠올리기 두 번(뜻 → 거꾸로/예문 빈칸), 사이에 다른 문제를 끼워 간격 두기 */
  const nw=items(L).filter(learnedToday);
  const r1=nw.map(x=>({t:"r",id:x.id,x,mode:"rec"}));
  const r2=nw.map(x=>({t:"r",id:x.id,x,practice:1,mode:!x.kana&&x.ex&&x.ex.includes(x.w)&&Math.random()<.5?"cloze":"rev"}));
  const qs=qsOf(L),dq=shuffle(dueList(qs)),uq=shuffle(qs.filter(q=>!S.srs[q.id])).sort((a,b)=>a.lv-b.lv);
  const cs=dq.concat(uq).slice(0,6).map(ctxItem);
  let list=cs.slice(0,2).concat(shuffle(cs.slice(2).concat(r1)),shuffle(r2));
  if(list.length<8){
    const extra=shuffle(items(L).filter(x=>S.srs[x.id]&&!learnedToday(x))).slice(0,8-list.length).map(x=>wordItem(x,"rev")).filter(Boolean);
    list=list.concat(extra);
  }
  ses.quiz=mkQuiz(list);
}
function buildWrite(){
  const L=S.lang,pool=items(L).filter(x=>!x.kana&&S.srs[x.id]);
  let ws=pool.filter(x=>isToday(S.srs[x.id].la));
  if(ws.length<2)ws=ws.concat(pool.filter(x=>!ws.includes(x)).sort((a,b)=>(S.srs[b.id].la||0)-(S.srs[a.id].la||0)).slice(0,4));
  ses.write=shuffle(ws.slice(0,6)).slice(0,3);ses.wtext=[];
}

/* ---------- 화면 조각 ---------- */
const pbar=(a,b)=>`<div class="pbar"><i style="width:${b?Math.round(a/b*100):0}%"></i></div>`;
function cardFront(c){
  const x=c.x;
  if(c.mode==="rev")return`<div class="prompt">${esc(x.m)}</div><div class="hint">${LNAME[x.lang]}로 떠올려 보세요</div>`;
  if(c.mode==="cloze")return`<p class="cloze ${x.lang}">${esc(x.ex.replace(x.w,"＿＿＿"))}</p><p class="hint">${esc(x.exm)}<br>빈칸에 들어갈 단어를 떠올려 보세요</p>`;
  return`<div class="word ${x.lang} ${x.kana?"big":""}">${esc(x.w)}</div><div class="hint">${x.kana?"읽는 법":"뜻과 읽는 법"}을 떠올려 보세요</div>`;
}
function cardBack(x){
  return`<div class="word ${x.lang} ${x.kana?"big":""}">${esc(x.w)}</div>${x.r&&!x.kana?`<div class="read">${esc(x.r)}</div>`:""}<div class="mean">${esc(x.m)}</div>${x.ex?`<p class="ex">${esc(x.ex)}<br><span>${esc(x.exm)}</span></p>`:""}${S.memo[x.id]?`<p class="memo">내 메모 · ${esc(S.memo[x.id])}</p>`:""}`;
}
const sayBtns=x=>`<div class="says"><button class="btn ghost" data-a="say" data-v="w">▶ 단어 발음</button>${x.ex?`<button class="btn ghost" data-a="say" data-v="ex">▶ 예문 발음</button>`:""}</div>`;

function quizView(z,end){
  if(!z||!z.list.length)return`<div class="empty"><h2>풀 문제가 아직 없어요</h2><p>먼저 오늘의 30분에서 새 단어를 익혀 보세요.</p>${end}</div>`;
  if(z.i>=z.list.length){
    const n=z.list.filter(x=>!x.retry&&!x.practice).length;
    return`<div class="empty"><div class="score">${z.score}<span>/${n}</span></div><p>${z.score===n?"전부 맞혔어요!":"틀린 문제는 4시간 뒤에 다시 나와요."}</p>
    ${z.wrong.length?`<ul class="wl">${z.wrong.map(w=>`<li><b>${esc(w.q)}</b><br>정답: ${esc(w.a)}</li>`).join("")}</ul>`:""}${end}</div>`;
  }
  const it=z.list[z.i],p=z.pick,done=p!==null;
  if(it.t==="r"){
    const x=it.x,f=z.flipped,lab=x.kana&&it.mode==="rec"?"읽는 법 떠올리기":MODE[it.mode];
    return`<div class="prog"><span>${z.i+1} / ${z.list.length}</span><span>맞힌 문제 ${z.score}</span></div>${pbar(z.i,z.list.length)}
    <p class="qs">${it.retry?"다시 떠올리기":it.practice?"한 번 더 · "+lab:"오늘 익힌 단어 · "+lab}</p>
    <button class="card ${f?"on":""}" data-a="qflip" aria-label="정답 확인"><span class="lvtag">${esc(lvName(x))}</span>${f?cardBack(x):cardFront({x,mode:it.mode})}</button>
    ${f?sayBtns(x)+`<div class="act row3"><button class="btn bad" data-a="qrate" data-v="0">몰랐어요</button><button class="btn mid" data-a="qrate" data-v="1">애매해요</button><button class="btn good" data-a="qrate" data-v="2">알았어요</button></div>`:`<div class="act"><button class="btn pri wide" data-a="qflip">떠올렸으면 정답 확인</button></div>`}`;
  }
  const opts=it.opts.map((o,i)=>{
    const c=done?(o.ok?"ok":i===p?"no":"dim"):"";
    return`<button class="opt ${c}" data-a="pick" data-v="${i}" ${done?"disabled":""}>${esc(o.o)}${done&&o.ot?`<small class="ot">${esc(o.ot)}</small>`:""}${done&&!o.ok&&o.no?`<small>${esc(o.no)}</small>`:""}</button>`}).join("");
  let why="";
  if(done){
    const right=it.opts[p].ok,head=`<b style="color:var(--${right?"ok":"bad"})">${right?"정답이에요":"아쉬워요"}</b>`;
    if(it.t==="c")why=`${it.tr?`<div class="why trs"><b>해석</b>${esc(it.tr)}</div>`:""}<div class="why">${head}${esc(it.why)}</div>${it.tip?`<div class="why tipbox"><b>풀이법</b>${esc(it.tip)}</div>`:""}`;
    else{const x=it.x;why=`<div class="why">${head}${esc(x.w)}${x.r&&!x.kana?` (${esc(x.r)})`:""} = ${esc(x.m)}${x.ex?`<br><br>${esc(x.ex)}<br><span class="note">${esc(x.exm)}</span>`:""}${S.memo[x.id]?`<br><span class="memo">내 메모 · ${esc(S.memo[x.id])}</span>`:""}</div>`}
    why+=`<p class="note" style="margin:8px 2px 0">${esc(z.info)}</p>`;
  }
  return`<div class="prog"><span>${z.i+1} / ${z.list.length}</span><span>맞힌 문제 ${z.score}</span></div>${pbar(z.i,z.list.length)}
  <p class="qs">${esc(it.s)}${it.sec&&!done?` · <span id="qt" data-lim="${it.sec}">0초 / 권장 ${it.sec}초</span>`:""}</p>${it.p?`<div class="psg">${esc(it.p)}</div>`:""}<p class="qq ${S.lang} ${it.p?"sm":""}">${esc(it.q)}</p>
  <div class="opts">${opts}</div>${why}
  ${done?`<div class="act"><button class="btn pri wide" data-a="next">${z.i+1<z.list.length?"다음 문제":"결과 보기"}</button></div>`:""}`;
}

const STEPV=[
function review(){
  const c=ses.cards[ses.ci];
  if(!c)return`<div class="empty"><h2>${ses.cards.length?"복습 끝!":"오늘 복습할 단어가 없어요"}</h2><p>${ses.cards.length?`${ses.st.rev}개 중 ${ses.st.ok}개를 확실히 기억했어요.`:"바로 새 단어를 익히러 가요."}</p><button class="btn pri wide" data-a="step" data-v="2">다음: 새 단어 익히기</button></div>`;
  const x=c.x,f=ses.flipped;
  return`<div class="prog"><span>${ses.ci+1} / ${ses.cards.length}</span><span>${c.first?(x.kana?"읽는 법 떠올리기":MODE[c.mode]):"다시 확인"}</span></div>${pbar(ses.ci,ses.cards.length)}
  <button class="card ${f?"on":""}" data-a="flip" aria-label="정답 확인"><span class="lvtag">${esc(lvName(x))}</span>${f?cardBack(x):cardFront(c)}</button>
  ${f?sayBtns(x)+`<div class="act row3"><button class="btn bad" data-a="rgrade" data-v="0">몰랐어요</button><button class="btn mid" data-a="rgrade" data-v="1">애매해요</button><button class="btn good" data-a="rgrade" data-v="2">알았어요</button></div>`:`<div class="act"><button class="btn pri wide" data-a="flip">떠올렸으면 정답 확인</button></div>`}`;
},
function learn(){
  const x=ses.learn[ses.li];
  if(!x)return`<div class="empty"><h2>${ses.learn.length?`새 단어 ${ses.learn.length}개를 익혔어요`:"오늘 익힐 새 단어가 없어요"}</h2><p>${ses.learn.length?"조금 뒤 섞어 풀기에서 보기 없이 직접 떠올려 볼 거예요.":"지금 단계의 단어를 모두 익혔어요. 홈에서 다음 단계를 열거나 Claude에게 단어 추가를 요청하세요."}</p><button class="btn pri wide" data-a="step" data-v="3">다음: 섞어 풀기</button></div>`;
  if(!ses.pq||ses.pq.id!==x.id)ses.pq={id:x.id,q:wordItem(x,"rec"),pick:null};
  const pq=ses.pq,head=`<div class="prog"><span>새 단어 ${ses.li+1} / ${ses.learn.length}</span><span>${esc(lvName(x))}</span></div>${pbar(ses.li,ses.learn.length)}`;
  if(pq.q&&pq.pick===null)return`${head}
  <p class="qs">처음 보는 단어예요. 틀려도 괜찮으니 ${x.kana?"읽는 법":"뜻"}을 추측해 보세요. 기록에는 남지 않아요.</p>
  <div class="card static pre"><div class="word ${x.lang} ${x.kana?"big":""}">${esc(x.w)}</div>${x.ex?`<p class="ex">${esc(x.ex)}</p>`:""}</div>
  <div class="opts" style="margin-top:12px">${pq.q.opts.map((o,i)=>`<button class="opt" data-a="ppick" data-v="${i}">${esc(o.o)}</button>`).join("")}</div>`;
  const guess=pq.q?pq.q.opts[pq.pick]:null;
  return`${head}
  ${guess?`<p class="guess ${guess.ok?"ok":"no"}">${guess.ok?"추측이 맞았어요!":`내 추측: ${esc(guess.o)} → 정답을 확인하세요`}</p>`:""}
  <div class="card on static">${cardBack(x)}</div>${sayBtns(x)}
  <label for="memo" class="ml">연상 메모 <span>· 떠오르는 연결고리를 적으면 오래 남아요</span></label>
  <input id="memo" value="${esc(S.memo[x.id]||"")}" placeholder="${x.kana?"예: ぬ는 め에 꼬리가 달린 모양":x.lang==="jp"?"예: 天気 = 하늘(天)의 기운(気) → 날씨":"예: borrow → 빌려 '오는' 것"}">
  <div class="act"><button class="btn pri wide" data-a="learned">따라 읽었어요 · 다음</button></div>`;
},
function mix(){
  return quizView(ses.quiz,`<button class="btn pri wide" data-a="step" data-v="4">오늘 학습 마치기</button>`);
},
function done(){
  const z=ses.quiz,n=z?z.list.filter(x=>!x.retry&&!x.practice).length:0,min=Math.max(1,Math.round((now()-ses.t0)/6e4));
  return`<div class="empty"><div class="score">${streak()}<span>일 연속</span></div><h2>오늘 학습 완료</h2>
  <ul class="wl"><li>복습 ${ses.st.rev}개 · 확실히 기억 ${ses.st.ok}개</li><li>새 단어 ${ses.st.nw}개</li>${n?`<li>섞어 풀기 ${z.score} / ${n}</li>`:""}<li>${min}분 공부했어요</li></ul>
  <p>오늘 익힌 단어는 자고 나면 정리돼요. 내일 복습에서 다시 만나요.</p>
  <div class="row2"><button class="btn" data-a="go" data-v="home">홈으로</button><button class="btn pri" data-a="go" data-v="quiz">퀴즈 더 풀기</button></div>
  <button class="btn wide" data-a="step" data-v="5">여유가 있으면: 오늘 단어로 문장 쓰기 (선택)</button></div>`;
},
function write(){
  if(!ses.write.length)return`<div class="empty"><h2>오늘은 문장 쓰기를 건너뛸게요</h2><p>가나 단계에는 문장 쓰기가 없어요. 단어를 익히기 시작하면 여기서 직접 문장을 만들어요.</p><button class="btn pri wide" data-a="step" data-v="4">돌아가기</button></div>`;
  const L=S.lang;
  return`<h2 style="margin-top:4px">문장 쓰기 (선택)</h2>
  <p class="note">짧아도, 틀려도 괜찮아요. 내 생활이나 좋아하는 이야기 속 장면으로 써 보세요. 직접 만든 문장이 가장 오래 남아요.</p>
  ${ses.write.map((x,i)=>`<div class="wr"><label for="w${i}"><b class="${x.lang}">${esc(x.w)}</b>${x.r&&!x.kana?` (${esc(x.r)})`:""} · ${esc(x.m)}</label>
  <textarea id="w${i}" placeholder="${esc(x.w)}${L==="jp"?"를 넣어 한 문장":"을(를) 넣어 한 문장"}">${esc(ses.wtext[i]||"")}</textarea>
  ${x.ex?`<details><summary>예문 참고하기</summary><p>${esc(x.ex)}<br><span class="note">${esc(x.exm)}</span></p></details>`:""}</div>`).join("")}
  <button class="btn wide" data-a="wcopy">Claude에게 첨삭받기용으로 복사</button>
  ${ses.wfb?`<textarea readonly aria-label="복사할 내용" style="margin-top:8px">${esc(ses.wfb)}</textarea><p class="note">자동 복사가 막혀 있어요. 위 칸을 길게 눌러 복사하세요.</p>`:""}
  <button class="btn pri wide" data-a="wdone">저장하기</button>`;
}];

/* ---------- 화면 ---------- */
const V={
home(){
  const L=S.lang,its=items(L),dueN=dueList(its).length+dueList(qsOf(L)).length,freshN=its.filter(x=>!S.srs[x.id]).length;
  const newN=Math.min(freshN,dueList(its).length>25?5:8),done=S.done[todayStr()+L],going=ses&&ses.lang===L&&ses.step<4;
  const rows=LV[L].map(([n,d],lv)=>{
    const p=mastery(L,lv),u=S.un[L],pct=p.total?Math.round(p.m/p.total*100):0,empty=!p.total;
    return`<li class="lv ${lv===u?"cur":""} ${lv>u?"lock":""}">
      <div><strong>${esc(n)}</strong><small>${esc(d)}${empty?" · 콘텐츠 준비 중":` · ${p.m}/${p.total} 익힘`}</small></div>
      <span class="tag">${lv<u?"완료":lv===u?"학습 중":"잠김"}</span>
      ${empty?"":`<div class="bar"><i style="width:${pct}%"></i></div>`}
      ${lv===u&&!empty?`<button class="btn sm" data-a="skip" data-v="${lv}">이미 알아요 · 다음 단계 열기</button>`:""}
      ${lv<u&&!empty?`<button class="btn sm" data-a="relearn" data-v="${lv}">이 단계 다시 배우기</button>`:""}
      ${lv<=u&&empty?`<small class="note" style="grid-column:1/-1">Claude에게 “${esc(n)} 단어 추가해줘”라고 말하면 채워드려요.</small>`:""}
    </li>`}).join("");
  const wk=(()=>{const d=new Date(),dow=(d.getDay()+6)%7,set=new Set(S.days),t=todayStr();d.setDate(d.getDate()-dow);
    return"월화수목금토일".split("").map((n,i)=>{const x=new Date(d);x.setDate(d.getDate()+i);const k=fmt(x);return`<li class="${set.has(k)?"on":""} ${k===t?"now":""}"><i></i><span>${n}</span></li>`}).join("")})();
  const st=streak(),dt=new Date(),dstr=`${dt.getMonth()+1}월 ${dt.getDate()}일 ${"일월화수목금토"[dt.getDay()]}요일`;
  const stepDone=i=>going&&ses.step>i+1||done;
  const tsteps=[["복습",`${dueList(its).length}개`],["새 단어",`${newN}개`],["섞어 풀기","떠올리기"]].map(([n,v],i)=>`<li class="${stepDone(i)?"ok":""} ${going&&ses.step===i+1?"cur":""}"><b>${stepDone(i)?"✓":i+1}</b><span>${n}</span><small>${v}</small></li>`).join("");
  const lg=S.tlog||[],last=lg[lg.length-1],td=lg.filter(x=>x.d===todayStr()).length,recent=lg.slice(-7);
  const rc=L!=="en"?"":`<section class="mcard rc">
    <div class="mh"><div><span class="kick">실전 감각 · 10문제 · 타이머</span><h3>토익 RC 실전</h3></div>
    ${recent.length?`<div class="spark"><ol>${recent.map(x=>`<li style="--h:${Math.max(10,Math.round(x.s/x.n*100))}%"></li>`).join("")}</ol><p>최근 <b>${last.s}/${last.n}</b>${td?` · 오늘 ${td}회`:""}</p></div>`:`<span class="pill">기록 없음</span>`}</div>
    <div class="parts"><span>Part 5</span><i></i><span>Part 6</span><i></i><span>Part 7</span><em>해석·풀이법</em></div>
    <button class="btn pri wide big" data-a="toeic">실전 시작</button>
  </section>`;
  const nb=S.lastBackup?Math.floor((Date.now()-S.lastBackup)/864e5):null;
  const fresh=!S.days.length&&!S.restoreSkip;
  const bk=fresh?`<section class="bkcard">
      <b>예전에 쓰던 기록이 있나요?</b>
      <p>링크가 바뀌었거나 브라우저 기록이 지워졌다면, 예전 앱의 단어장 탭에서 복사한 백업 코드를 붙여넣어 이어서 공부할 수 있어요.</p>
      <textarea id="rs2" placeholder="백업 코드 붙여넣기" aria-label="백업 코드"></textarea>
      <div class="row2"><button class="btn" data-a="fresh">처음이에요</button><button class="btn pri" data-a="restore" data-v="home">이어서 하기</button></div>
    </section>`:S.days.length&&(nb===null||nb>=3)?`<button class="bkbar" data-a="copy"><span>${nb===null?"아직 백업한 적이 없어요":`마지막 백업 ${nb}일 전`}</span><b>백업 코드 복사</b></button>`:"";
  return`${bk}<section class="hero">
    <div class="hrow"><div><p class="date">${dstr}${todayN()?` · 오늘 ${todayN()}문제`:""}</p>
    <h2 class="hl">${st?`<em>${st}일째</em> 이어가는 중`:"오늘 첫걸음을 떼 볼까요"}</h2></div></div>
    <ol class="week">${wk}</ol>
  </section>
  <div class="mains">
  <section class="mcard">
    <div class="mh"><div><span class="kick">단어 · 어휘 · ${done?"오늘 완료":going?"진행 중":"약 30분"}</span><h3>오늘의 30분</h3></div><button class="pill" data-a="go" data-v="quiz">퀴즈만 풀기</button></div>
    <ol class="tl">${tsteps}</ol>
    <button class="btn pri wide big" data-a="startses">${going?"이어하기":done?"한 번 더 하기":"시작하기"}</button>
  </section>
  ${rc}
  </div>
  <h2>${LNAME[L]} 단계</h2>
  <ol class="path">${rows}</ol>
  <p class="note">몰랐던 건 몇 문제 뒤에 한 번 더 보고 4시간 뒤에, 애매한 건 하루 뒤에, 아는 건 일주일 이상 뒤에 다시 나와요. 새로 익힌 단어는 맞혀도 다음 날 한 번 더 확인해요. 빨리 맞히고 정답률이 높을수록 간격이 길어져요.</p>`;
},
session(){
  if(!ses||ses.lang!==S.lang)startSession();
  const head=`<div class="shead"><div class="steps">${STEPS.map((n,i)=>`<span class="${i+1===ses.step?"on":i+1<ses.step?"done":""}">${i+1}. ${n}</span>`).join("")}${ses.step===5?`<span class="on">문장 쓰기</span>`:""}</div><span class="clock">${Math.floor((now()-ses.t0)/6e4)}분 / 30분</span></div>`;
  return head+STEPV[ses.step-1]();
},
quiz(){
  return quizView(quiz,`<div class="row2"><button class="btn" data-a="go" data-v="home">홈으로</button><button class="btn pri" data-a="newquiz">한 번 더</button></div>`);
},
book(){
  const L=S.lang,my=S.my.filter(x=>x.lang===L),notes=S.notes.filter(n=>n.lang===L).slice(-20).reverse();
  return`<h2 style="margin-top:4px">내 ${LNAME[L]} 단어 추가</h2>
  <p class="note">만화나 책에서 본 단어를 넣어 두면 새 단어 익히기와 복습에 섞여 나와요.</p>
  <form id="add">
    <div class="grid2"><div><label for="fw">단어</label><input id="fw" name="w" required placeholder="${L==="jp"?"例: 猫":"e.g. reimburse"}"></div>
    <div><label for="fr">${L==="jp"?"읽는 법":"발음 메모"}</label><input id="fr" name="r" placeholder="${L==="jp"?"ねこ":"선택"}"></div></div>
    <label for="fm">뜻</label><input id="fm" name="m" required placeholder="${L==="jp"?"고양이":"(비용을) 환급하다"}">
    <label for="fe">예문 (선택)</label><input id="fe" name="ex">
    <label for="fx">예문 뜻 (선택)</label><input id="fx" name="exm">
    <button class="btn pri">추가하기</button>
  </form>
  <h2>내 단어 ${my.length}개</h2>
  ${my.length?`<ul class="mylist">${my.map(x=>`<li><div><b>${esc(x.w)}</b> ${x.r?`<span>${esc(x.r)}</span>`:""}<br><span>${esc(x.m)}</span></div><button class="x" data-a="del" data-v="${esc(x.id)}" aria-label="${esc(x.w)} 삭제">삭제</button></li>`).join("")}</ul>`:`<p class="note">아직 추가한 단어가 없어요.</p>`}
  <h2>내가 쓴 문장</h2>
  ${notes.length?`<ul class="wl">${notes.map(n=>`<li><b>${esc(n.w)}</b> · <span class="note">${esc(n.d)}</span><br>${esc(n.text)}</li>`).join("")}</ul>`:`<p class="note">문장 쓰기 단계에서 쓴 문장이 여기에 모여요.</p>`}
  <h2>기록 백업</h2>
  <p class="note">학습 기록은 이 휴대폰 브라우저에만 저장돼요. 가끔 백업 코드를 복사해서 메모장에 보관해 두세요.</p>
  <button class="btn wide" data-a="copy">백업 코드 복사</button>
  ${copyFallback?`<textarea readonly style="margin-top:8px" aria-label="백업 코드">${esc(copyFallback)}</textarea><p class="note">자동 복사가 막혀 있어요. 위 칸을 길게 눌러 전체 선택해서 복사하세요.</p>`:""}
  <label for="rs" style="display:block;margin-top:14px">복원하기</label>
  <textarea id="rs" placeholder="백업 코드를 붙여넣으세요"></textarea>
  <button class="btn wide" data-a="restore">이 코드로 이어서 불러오기</button>`;
}};

const main=document.getElementById("main");
function render(){
  document.body.dataset.lang=S.lang;
  document.body.dataset.mode=view==="quiz"&&quiz&&quiz.toeic?"rc":"";
  main.innerHTML=V[view]();
  document.querySelectorAll(".seg button").forEach(b=>b.classList.toggle("on",b.dataset.v===S.lang));
  document.querySelectorAll("#nav button").forEach(b=>{b.classList.toggle("on",b.dataset.v===view);b.setAttribute("aria-current",b.dataset.v===view?"page":"false")});
}
const top0=()=>window.scrollTo(0,0);
function go(v){
  view=v;
  if(v==="quiz")buildFreeQuiz();
  copyFallback="";render();top0();
}
const curQuiz=()=>view==="session"?ses.quiz:quiz;
function collectWrite(){ses.write.forEach((x,i)=>{const el=document.getElementById("w"+i);if(el)ses.wtext[i]=el.value.trim()})}

const A={
  go,
  lang(v){if(S.lang===v)return;S.lang=v;save();go(view)},
  startses(){if(!(ses&&ses.lang===S.lang&&ses.step<4))startSession();go("session")},
  step(v){
    const n=+v;
    if(n===3)buildMix();
    if(n===4){S.done[todayStr()+S.lang]=1;markDay();save()}
    if(n===5)buildWrite();
    ses.step=n;ses.shownAt=now();render();top0();
  },
  ppick(v){if(!ses.pq||ses.pq.pick!==null)return;ses.pq.pick=+v;const x=ses.learn[ses.li];say(x.w,x.lang);render()},
  qflip(){const z=curQuiz();if(!z||z.flipped)return;z.thinkMs=now()-z.shownAt;z.flipped=true;render()},
  qrate(v){
    const z=curQuiz(),it=z.list[z.i],q=+v,rest=z.list.length-z.i-1;
    if(!it.retry&&!it.practice){
      const s=grade(it.id,q,z.thinkMs);if(q===2)z.score++;
      if(q===0&&rest>=3){z.list.splice(Math.min(z.list.length,z.i+6),0,{...it,retry:1,mode:"rec"});toast("몇 문제 뒤에 한 번 더 나와요")}
      else toast(`다음 복습: ${when(s)}`);
      if(q===0)z.wrong.push({q:it.x.w,a:it.x.m});
    }else toast(q===0?"괜찮아요. 내일 복습에서 다시 만나요":"좋아요");
    z.i++;z.flipped=false;z.thinkMs=null;z.shownAt=now();render();top0();
  },
  flip(){if(ses.flipped)return;ses.thinkMs=now()-ses.shownAt;ses.flipped=true;render()},
  rgrade(v){
    const c=ses.cards[ses.ci],q=+v,rest=ses.cards.length-ses.ci-1;
    if(c.first){
      const s=grade(c.x.id,q,ses.thinkMs);ses.st.rev++;if(q===2)ses.st.ok++;
      if(q===0&&rest>=3){ses.cards.splice(Math.min(ses.cards.length,ses.ci+6),0,{x:c.x,mode:"rec",first:false});toast("몇 장 뒤에 한 번 더 나와요")}
      else toast(`다음 복습: ${when(s)}`);
    }else toast(q===0?"4시간 뒤에 다시 나와요":"좋아요. 기록은 처음 답한 대로 유지돼요");
    ses.ci++;ses.flipped=false;ses.shownAt=now();ses.thinkMs=null;render();
  },
  learned(){
    const x=ses.learn[ses.li],m=(document.getElementById("memo")?.value||"").trim();
    if(m)S.memo[x.id]=m;else delete S.memo[x.id];
    S.srs[x.id]={ivl:0,ef:2.5,n:0,c:0,due:now(),la:now()};
    ses.st.nw++;ses.li++;ses.pq=null;markDay();save();render();top0();
  },
  say(v){
    let x=null;
    if(view==="session")x=ses.step===1?ses.cards[ses.ci]?.x:ses.step===2?ses.learn[ses.li]:ses.step===3?ses.quiz?.list[ses.quiz.i]?.x:null;
    if(x)say(v==="ex"?x.ex:x.w,x.lang);
  },
  pick(v){
    const z=curQuiz();if(!z||z.pick!==null)return;
    const it=z.list[z.i],i=+v,ok=it.opts[i].ok,ms=now()-z.shownAt;
    z.pick=i;
    if(it.t==="w"&&it.x)say(it.x.w,it.x.lang);
    if(it.retry){z.info=ok?"다시 풀기 정답! 기록은 처음 답한 대로 유지돼요":"이 문제는 4시간 뒤에 다시 나와요";render();return}
    const lim=it.sec?it.sec*1000:0,slow=ms>(lim||SPD[kindOf(it.id)][1])&&ms<=120000;
    const s=grade(it.id,ok?(slow?1:2):0,ms,lim);
    if(ok){z.score++;z.info=`고민 시간 ${(ms/1000).toFixed(1)}초${it.sec?` / 권장 ${it.sec}초`:""}${slow?" · 시간이 오래 걸려 애매함으로 기록":""} · 다음 복습 ${when(s)}`}
    else{
      z.wrong.push({q:it.q,a:it.opts.find(o=>o.ok).o});
      const rest=z.list.length-z.i-1;
      if(rest>=3){z.list.splice(Math.min(z.list.length,z.i+6),0,{...it,retry:1,s:"다시 풀기 · "+it.s,opts:shuffle(it.opts)});z.info="몇 문제 뒤에 한 번 더 나와요"}
      else z.info="4시간 뒤에 다시 나와요";
    }
    render();
  },
  next(){const z=curQuiz();z.i++;z.pick=null;z.shownAt=now();
    if(z.toeic&&z.i>=z.list.length&&!z.logged){z.logged=1;S.tlog=(S.tlog||[]).concat({d:todayStr(),s:z.score,n:z.list.filter(x=>!x.retry).length,m:Math.round((now()-z.t0)/1000)}).slice(-50);save()}
    render();top0()},
  newquiz(){const t=quiz&&quiz.toeic;if(t){buildToeic();quiz.toeic=1}else buildFreeQuiz();render();top0()},
  toeic(){buildToeic();quiz.toeic=1;view="quiz";render();top0()},
  wcopy(){
    collectWrite();
    const lines=ses.write.map((x,i)=>ses.wtext[i]?`- ${x.w}(${x.m}): ${ses.wtext[i]}`:"").filter(Boolean);
    if(!lines.length){toast("먼저 문장을 하나 이상 써 주세요");return}
    const text=`${LNAME[S.lang]} 문장 첨삭해줘. 자연스러운지, 틀린 곳이 있는지 알려줘.\n${lines.join("\n")}`;
    Promise.resolve().then(()=>navigator.clipboard.writeText(text)).then(()=>toast("복사했어요. Claude에게 붙여넣어 보세요")).catch(()=>{ses.wfb=text;render()});
  },
  wdone(){
    collectWrite();
    ses.write.forEach((x,i)=>{if(ses.wtext[i])S.notes.push({d:todayStr(),lang:S.lang,w:x.w,text:ses.wtext[i]})});
    if(S.notes.length>300)S.notes=S.notes.slice(-300);
    toast("문장을 저장했어요. 단어장 탭에서 볼 수 있어요");A.step(4);
  },
  skip(v){
    const lv=+v,L=S.lang,t=now(),prev=JSON.parse(JSON.stringify(S.srs)),prevU=S.un[L];
    W.filter(x=>x.lang===L&&x.lv===lv).map(x=>x.id).concat(Q.filter(x=>x.lang===L&&x.lv===lv).map(x=>x.id)).forEach(id=>{
      const s=S.srs[id]||{ivl:0,ef:2.5,n:0,c:0};if(s.ivl<7){s.ivl=7;s.due=t+7*DAY}S.srs[id]=s});
    if(S.un[L]<=lv&&lv<3)S.un[L]=lv+1;
    if(ses&&ses.lang===L&&ses.step===1)ses=null;
    save();render();
    toast(`${LV[L][lv][0]} 단계를 건너뛰었어요`,()=>{S.srs=prev;S.un[L]=prevU;ses=null;save();render()});
  },
  relearn(v){
    const lv=+v,L=S.lang,prev=JSON.parse(JSON.stringify(S.srs)),prevU=S.un[L];
    /* 실제로 한 번도 풀지 않았는데 '이미 알아요'로 넘긴 항목만 처음 상태로 돌림 */
    const ids=W.filter(x=>x.lang===L&&x.lv===lv).map(x=>x.id).concat(Q.filter(x=>x.lang===L&&x.lv===lv).map(x=>x.id));
    let n=0;ids.forEach(id=>{const s=S.srs[id];if(s&&!s.n&&!s.la){delete S.srs[id];n++}});
    S.un[L]=Math.min(S.un[L],lv);ses=null;save();render();
    toast(n?`${LV[L][lv][0]} 단계 ${n}개를 새 항목으로 되돌렸어요`:`${LV[L][lv][0]} 단계를 다시 학습 중으로 바꿨어요`,()=>{S.srs=prev;S.un[L]=prevU;save();render()});
  },
  del(id){
    const i=S.my.findIndex(x=>x.id===id);if(i<0)return;
    const [gone]=S.my.splice(i,1),st=S.srs[id];delete S.srs[id];save();render();
    toast(`“${gone.w}” 삭제했어요`,()=>{S.my.splice(i,0,gone);if(st)S.srs[id]=st;save();render()});
  },
  undo(){if(undoFn){undoFn();undoFn=null;T.classList.remove("on")}},
  copy(){
    S.lastBackup=Date.now();save();
    const code=JSON.stringify(S);
    Promise.resolve().then(()=>navigator.clipboard.writeText(code)).then(()=>{toast("백업 코드를 복사했어요. 메모장에 붙여 두세요");if(view==="home")render()}).catch(()=>{view="book";copyFallback=code;render();top0()});
  },
  restore(v){
    const el=document.getElementById(v==="home"?"rs2":"rs"),t=(el?.value||"").trim();
    try{const d=JSON.parse(t);if(!d||typeof d.srs!=="object")throw 0;mergeState(d);migrate();save();ses=null;toast("기록을 이어서 불러왔어요");go("home")}
    catch(e){toast("백업 코드가 올바르지 않아요. 처음부터 끝까지 전부 붙여넣었는지 확인해 주세요")}
  },
  fresh(){S.restoreSkip=1;save();render()}
};

document.addEventListener("click",e=>{
  const b=e.target.closest("[data-a]");if(!b)return;
  const f=A[b.dataset.a];if(f){e.preventDefault();f(b.dataset.v,b)}
});
main.addEventListener("submit",e=>{
  if(e.target.id!=="add")return;
  e.preventDefault();
  const f=new FormData(e.target),g=k=>String(f.get(k)||"").trim();
  if(!g("w")||!g("m"))return;
  S.my.push({id:"m"+now().toString(36),lang:S.lang,w:g("w"),r:g("r"),m:g("m"),ex:g("ex"),exm:g("exm")});
  save();toast(`“${g("w")}” 추가했어요`);render();
  document.getElementById("fw")?.focus();
});

setInterval(()=>{const el=document.getElementById("qt");if(!el)return;const z=curQuiz();if(!z)return;const sec=Math.floor((now()-z.shownAt)/1000),lim=+el.dataset.lim;el.textContent=`${sec}초 / 권장 ${lim}초`;el.classList.toggle("over",sec>lim)},500);
render();

/* 설치형 앱: 오프라인 캐시 */
if("serviceWorker" in navigator){try{navigator.serviceWorker.register("sw.js").catch(()=>{})}catch(e){}}
})();

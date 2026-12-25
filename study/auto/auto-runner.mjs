// 自動生成ランナー(GitHub Actionsで定期実行)。Node 20以上・追加ライブラリなし
// Supabaseの auto_jobs テーブルから「命令中」の命令を読み、時間になった分を作成して投稿します。
import fs from 'node:fs';
const URL_=process.env.SUPABASE_URL,SK=process.env.SUPABASE_SERVICE_KEY;
if(!URL_||!SK){console.error('SUPABASE_URL / SUPABASE_SERVICE_KEY のSecretsが未設定です');process.exit(1)}
const H={apikey:SK,authorization:'Bearer '+SK,'content-type':'application/json'};
const log=(...a)=>console.log(new Date().toISOString(),...a);
const aiTex=x=>{const m={'\\parallel':'∥','\\angle':'∠','\\circ':'°','\\degree':'°','\\times':'×','\\div':'÷','\\cdot':'・','\\pi':'π','\\leq':'≤','\\le':'≤','\\geq':'≥','\\ge':'≥','\\neq':'≠','\\ne':'≠','\\triangle':'△','\\perp':'⊥','\\therefore':'∴','\\because':'∵','\\pm':'±','\\infty':'∞','\\to':'→','\\rightarrow':'→','\\alpha':'α','\\beta':'β','\\theta':'θ','\\equiv':'≡','\\sim':'∽','\\cong':'≅','\\quad':' ','\\,':' ','\\ ':' ','\\%':'%'},wrap=t=>/^\w+$/.test(t)?t:'('+t+')';let r=x;
 for(let i=0;i<3;i++)r=r.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g,(_,a,b)=>wrap(a)+'/'+wrap(b)).replace(/\\sqrt\{([^{}]*)\}/g,'√($1)').replace(/\\(?:text|mathrm|overline|bar)\{([^{}]*)\}/g,'$1').replace(/\\(?:widehat|hat)\{([^{}]*)\}/g,'∠$1');
 r=r.replace(/\^\s*\\circ/g,'°').replace(/\\[a-zA-Z]+|\\[ ,%]/g,t=>m[t]||'').replace(/\^\{?([0-9n])\}?/g,(_,d)=>({0:'⁰',1:'¹',2:'²',3:'³',4:'⁴',5:'⁵',6:'⁶',7:'⁷',8:'⁸',9:'⁹',n:'ⁿ'})[d]).replace(/_\{?([0-9])\}?/g,(_,d)=>'₀₁₂₃₄₅₆₇₈₉'[d]).replace(/[{}]/g,'').replace(/∠ /g,'∠');return r.trim()};
const aiTx=s=>String(s==null?'':s).replace(/\\n/g,'\n').replace(/\$\$?([^$]+)\$\$?/g,(_,x)=>aiTex(x));

const SUBJ=['数学','国語','英語','理科','社会'],BASE={t:'c4',q:'',c:['','','',''],k:0,ans:'',dmg:400,time:0,img:'',aud:'',e:'',eimg:''},DEF={dmg:400,time:0,hp:2000,wd:0,fd:0};
const key=s=>String(s).replace(/[\s　、。,.?？!！「」()（）]/g,'').toLowerCase().slice(0,50);
/* ---- 日時 ---- */
function runs(j,from,n){const s=j.sch,off=j.tz*6e4,out=[],end=j.until?new Date(j.until+'T23:59:59Z').getTime()-off:Infinity,d0=new Date(from+off);d0.setUTCHours(0,0,0,0);
 for(let i=0;i<500&&out.length<n;i++){const day=d0.getTime()+i*864e5,dow=new Date(day).getUTCDay(),at=(h,m)=>day+(h*60+m)*6e4-off;let ts=[];const hm=()=>s.time.split(':').map(Number);
  if(s.t=='day')ts=[at(...hm())];else if(s.t=='week'){if(s.days.includes(dow))ts=[at(...hm())]}else for(let h=s.from;h<=s.to;h+=Math.max(1,s.n))ts.push(at(h,0));
  for(const t of ts)if(t>from&&t<=end&&out.length<n)out.push(t)}return out}
function assign(j,plan,times){const out=[];let last=plan.length?plan[plan.length-1].slot:-1;const used=j.slots.map((_,i)=>plan.filter(p=>p.slot==i).length);
 for(const t of times){let pick=-1;for(let k=1;k<=j.slots.length;k++){const i=(last+k)%j.slots.length,x=j.slots[i];if((!x.times||used[i]<x.times)&&(!x.until||t<=new Date(x.until+'T23:59:59Z').getTime()-j.tz*6e4)){pick=i;break}}if(pick<0)break;used[pick]++;last=pick;out.push({at:t,slot:pick})}return out}
/* ---- AI ---- */
async function callAI(ai,prompt,sys){const k=ai.k;if(!k)throw new Error('APIキーがありません');let url,h={'content-type':'application/json'},body,pick;
 if(ai.p=='g'){url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ai.m)}:generateContent`;h['x-goog-api-key']=k;body={system_instruction:{parts:[{text:sys}]},contents:[{role:'user',parts:[{text:prompt}]}]};pick=j=>((j.candidates||[])[0]?.content?.parts||[]).map(p=>p.text||'').join('')}
 else if(ai.p=='o'){url='https://api.openai.com/v1/chat/completions';h.authorization='Bearer '+k;body={model:ai.m,messages:[{role:'system',content:sys},{role:'user',content:prompt}]};pick=j=>j.choices[0].message.content}
 else{url='https://api.anthropic.com/v1/messages';h['x-api-key']=k;h['anthropic-version']='2023-06-01';body={model:ai.m,max_tokens:8000,system:sys,messages:[{role:'user',content:prompt}]};pick=j=>(j.content||[]).map(c=>c.text||'').join('')}
 const r=await fetch(url,{method:'POST',headers:h,body:JSON.stringify(body)}),j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(`${ai.p}/${ai.m} HTTP ${r.status}: ${JSON.stringify(j.error||j).slice(0,200)}`);const t=pick(j);if(!t)throw new Error('空の返答');return t}
async function tryAI(j,prompt,sys){let er;for(const ai of j.ais){try{return await callAI(ai,prompt,sys)}catch(e){er=e;log('AI失敗',e.message)}}throw er||new Error('使えるAIがありません')}
const jsonOf=(t,re)=>{const m=t.match(re);if(!m)throw new Error('JSONを読み取れません');return JSON.parse(m[0])};
/* ---- 予定の作成・延長 ---- */
async function extend(j,js){const base=js.plan,from=base.length?base[base.length-1].at:Date.now(),rs=assign(j,base,runs(j,from,j.pn||7));if(!rs.length){js.end=true;return 0}
 const desc=rs.map((r,i)=>{const x=j.slots[r.slot];return `${i+1}: ${x.subj} ${x.grade} ${x.term||''} 単元:${x.unit||'おまかせ'} タイトル指定:${x.title||'なし'} ${x.extra||''}`}).join('\n');let pl=[];
 try{pl=jsonOf(await tryAI(j,`${j.txt}\n\n次の${rs.length}回分の作成予定を、JSON配列のみで返してください。形式: [{"title":"40字以内","outline":"その回で作る問題の大まかな内容"}]。内容が重ならないように。\n${desc}`,'あなたは中学生向け問題集の編集者です。JSONだけを返します。'),/\[[\s\S]*\]/)}catch(e){log('予定のAI作成に失敗。仮タイトルを使います')}
 rs.forEach((r,i)=>{const x=j.slots[r.slot],p=pl[i]||{};base.push({...r,title:String(p.title||x.title||`${x.unit||x.subj} 練習`).slice(0,40),outline:String(p.outline||`${x.subj}${x.unit?' '+x.unit:''}の問題`),d:''})});return rs.length}
/* ---- 作成・投稿 ---- */
async function make(j,p,seen,js,owner){const s=j.slots[p.slot],keys=new Set(seen.map(x=>x.k)),rec=seen.slice(-100).map(x=>'・'+x.q).join('\n'),ok=[];
 const ask=async extra=>{const t=await tryAI(j,`${j.txt}\n\n【今回の依頼】教科:${s.subj} 学年:${s.grade} 学期:${s.term||'指定なし'} 単元:${s.unit||'おまかせ'} 問題数:${s.n} 形式:${s.fmt} タイトル:${s.title||p.title}\n内容:${p.outline}\n${s.extra||''}\n${extra}\n次のJSONオブジェクトだけを返してください(説明やコードブロックは不要)。数式にLaTeXは使わず、∥ ∠ ° ² √ など普通の文字で。改行を表す\\nは書かず、問題文は1行で。\n{"title":"","subject":"${s.subj}","grade":"${s.grade}","term":"${s.term||''}","unit":"","desc":"","questions":[{"type":"choice4か write","q":"問題文","choices":["","","",""],"answer":"choice4は0〜3の番号、writeは答えの文字列","explain":"解説"}]}\n【重複禁止】次の問題と同じ・似た問題は作らない:\n${rec||'(なし)'}`,'あなたは中学生向けの問題作成者です。JSONだけを返します。');return jsonOf(t,/\{[\s\S]*\}/)};
 const take=D=>(D.questions||[]).forEach(q=>{if(ok.length>=s.n)return;const tx=aiTx(q.q||'').trim();if(!tx)return;const w=q.type=='write',ch=(q.choices||[]).map(x=>aiTx(x).trim());
  if(w){if(!String(q.answer||'').trim())return}else{if(ch.length<4||ch.some(x=>!x)||!(q.answer>=0&&q.answer<=3))return}
  const k=key(tx);if(keys.has(k))return;keys.add(k);ok.push({...BASE,...DEF,t:w?'w':'c4',q:tx,c:w?[]:ch.slice(0,4),k:w?0:+q.answer,ans:aiTx(w?q.answer:(q.explain||'')),nh:false})});
 const D=await ask('');take(D);
 if(ok.length<s.n)take(await ask(`不足しているので、あと${s.n-ok.length}問だけ、上の問題や次の問題とも重複しない別の問題を作ってください:\n${ok.map(q=>'・'+q.q.slice(0,50)).join('\n')}`));
 if(!ok.length)throw new Error('重複しない問題を作れませんでした');
 const row={author_id:owner,author_name:(j.name||'名無し')+' AI',title:String(D.title||p.title).slice(0,40),subject:SUBJ.includes(D.subject)?D.subject:s.subj,vis:j.vis,items:ok},opt={description:String(D.desc||'').slice(0,200),grade:D.grade||s.grade||'',term:D.term||s.term||'',unit:D.unit||s.unit||''};
 for(;;){const r=await fetch(URL_+'/rest/v1/qsets',{method:'POST',headers:{...H,prefer:'return=minimal'},body:JSON.stringify({...row,...opt})});
  if(r.ok)break;const t=await r.text(),c=Object.keys(opt).find(k=>t.includes("'"+k+"'")||new RegExp('column.*'+k,'i').test(t));if(!c)throw new Error('投稿失敗 '+r.status+' '+t.slice(0,200));delete opt[c]}
 ok.forEach(q=>{const e={k:key(q.q),q:q.q.slice(0,40)};seen.push(e);js.seen.push(e)});return `${ok.length}問を投稿`}
/* ---- メイン ---- */
const rr=await fetch(URL_+'/rest/v1/auto_jobs?st=eq.run&select=*',{headers:H});
if(!rr.ok){console.error('auto_jobs を取得できません',rr.status,await rr.text());process.exit(1)}
const rows=await rr.json(),seenBy={};let budget=3;
rows.forEach(r=>(seenBy[r.owner]??=[]).push(...((r.state&&r.state.seen)||[])));
log('命令中:',rows.length,'件');
for(const r of rows){const j={...r.data,id:r.id,tz:r.data.tz??540},js=r.state||{};js.plan??=[];js.seen??=[];js.end??=false;const seen=seenBy[r.owner];
 try{
 if(j.until&&Date.now()>new Date(j.until+'T23:59:59Z').getTime()-j.tz*6e4)js.end=true;
 while(!js.end&&budget>0){const p=js.plan.find(x=>!x.d&&x.at<=Date.now());if(!p)break;
  if(Date.now()-p.at>108e5){p.d='skip';p.m='時間超過';continue}
  budget--;try{p.m=await make(j,p,seen,js,r.owner);p.d='ok';log('OK',r.id,p.title,p.m)}catch(e){p.d='ng';p.m=String(e.message).slice(0,120);log('NG',r.id,p.title,e.message)}}
 if(!js.end&&js.plan.filter(x=>!x.d).length<2)await extend(j,js).catch(e=>log('予定延長失敗',e.message))
 }catch(e){log('エラー',r.id,e.message)}
 js.plan=js.plan.slice(-60);js.seen=js.seen.slice(-300);
 const pr=await fetch(URL_+'/rest/v1/auto_jobs?id=eq.'+encodeURIComponent(r.id),{method:'PATCH',headers:{...H,prefer:'return=minimal'},body:JSON.stringify(js.end?{state:js,st:'end'}:{state:js})});
 if(!pr.ok)log('状態の保存に失敗',await pr.text())}
log('完了');
/* Lab 6. Static, accessible standalone worksheet matching Lab 5.
 * Browser restrictions are deterrents only, not reliable evidence of misconduct.
 */
(() => {
  'use strict';
  const root = document.getElementById('cl6');
  if (!root) return;
  const CONFIG = window.CL6_CONFIG || {};
  const KEY = 'ling3306-cl-lab6-v1';
  const JOURNAL = 'https://ricl.aelinco.es/index.php/ricl';
  const GLOSSARY_SIZE = 10;
  const GLOSSARY_MIN_WORDS = 10;
  const defs = [
    { title:'Students and article selection' },
    { title:'Research questions and methodology', fields:[
      {key:'questions', label:'Research question(s)', min:25, prompt:'Identify the research question(s), aims or hypotheses. Explain what the authors want to investigate. If no research questions are explicitly stated, identify the research aim and make it clear that you inferred the question(s).'},
      {key:'methodology', label:'Methodology', min:80, prompt:'Describe the research design and the main steps in the analysis. Explain what was measured, how the data were selected or processed, and how the methods address the research questions.'}
    ]},
    { title:'Corpora and tools', fields:[
      {key:'corpora', label:'Corpus (corpora) employed or assembled', min:80, prompt:'Identify the corpus or corpora used. Describe their sources, size, language(s), text types, time period and selection criteria, where reported. If the authors assembled a corpus, explain how. Note any important information that is missing.'},
      {key:'tools', label:'Tools used', min:25, prompt:'Identify the software, corpus platforms or other tools used for corpus annotation, data analysis and visualization. Explain what they were used for. If tools are not specified, state this and explain what the article does report.'}
    ]},
    { title:'Findings', fields:[
      {key:'findings', label:'Findings', min:80, prompt:'Summarize the main findings in your own words. Relate them to the research questions and explain at least one concrete result (e.g., a frequency, a pattern, a comparison or an example) from the article.'}
    ]},
    { title:'Limitations and implications', fields:[
      {key:'limitations', label:'Limitations and implications', min:80, prompt:'Discuss the limitations of the study and what its findings imply for corpus linguistics or the topic under investigation. Distinguish limitations acknowledged by the authors from your own observations. Explain how these limitations might affect the interpretation of the results.'}
    ]},
    { title:'Relevance to your final project', fields:[
      {key:'relevance', label:'Relevance to your final project', min:80, prompt:'Explain how the article relates to your chosen final project topic. Identify which ideas, data sources, methods or tools could inform your own research, and explain what you would adopt or adapt and why.'}
    ]},
    { title:'Glossary' },
    { title:'Review and submission' },
  ];
  const fields = defs.flatMap(d=>d.fields||[]);
  const initial = () => ({version:1,step:0,name1:'',name2:'',name3:'',thirdStudent:false,topic:'',articleTitle:'',articleUrl:'',reference:'',doi:'',keywords:'',answer:{},glossary:Array.from({length:GLOSSARY_SIZE},()=>({term:'',definition:''})),pastes:0,pasteLog:[]});
  let state=initial();
  try {
    const saved=JSON.parse(localStorage.getItem(KEY)||'null');
    if(saved?.version===1){
      state={...initial(),...saved,answer:{...saved.answer},glossary:Array.from({length:GLOSSARY_SIZE},(_,i)=>({term:saved.glossary?.[i]?.term||'',definition:saved.glossary?.[i]?.definition||''}))};
      state.thirdStudent=Boolean(saved.thirdStudent || String(saved.name3||'').trim());
      state.step=Math.max(0,Math.min(7,Number(state.step)||0));
    }
  } catch (_) { /* Ignore damaged drafts. */ }
  let busy = false;
  let lastPasteAt = 0;
  let toastTimer;
  let saveErrorShown=false;
  const $ = selector => document.querySelector(selector);
  const work = $('#cl6-work');
  const progress = $('#cl6-progress-rule');
  const safe = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const wordCount = s => String(s||'').trim().split(/\s+/u).filter(Boolean).length;
  const isHttp = v => {try {let x = new URL(v); return x.protocol==='http:' || x.protocol==='https:';}catch(_){return false;}};
  const count = key => wordCount(state.answer[key]);
  const pasteDeduction = () => Math.min(100, Math.max(0, Number(state.pastes)||0)*50);
  const remainingPoints = () => 100 - pasteDeduction();
  function autosave() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      saveErrorShown=false;
    } catch(_) {
      if(!saveErrorShown){toast('Your browser could not save the draft on this device.');saveErrorShown=true;}
    }
  }
  function toast(message) {
    const el = $('#cl6-toast');
    el.textContent = message; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.hidden=true, 5000);
  }
  function header(title, number, prompt, lead='') {
    return `<div class="cl6-task-heading"><div class="cl6-section-number">Task ${number}</div>
      <h2>${safe(title)}</h2></div>${lead ? `<p class="cl6-reference">${lead}</p>`:''}<p class="cl6-question">${prompt}</p>`;
  }
  function input(key, label, placeholder='', options={}) {
    const val = safe(state[key] || '');
    return `<div class="cl6-field"><label for="cl6-${key}">${label}${options.required?' *':''}</label><input id="cl6-${key}" type="${options.type||'text'}" data-property="${key}" value="${val}" placeholder="${safe(placeholder)}" autocomplete="off" ${options.required?'required':''}></div>`;
  }

  function writing(key,min,label,placeholder='Write your answer in your own words.') {
    return `<div class="cl6-field"><label for="cl6-answer-${key}">${safe(label)}</label>
      <textarea id="cl6-answer-${key}" class="cl6-writing${min===25?' cl6-criterion-writing':''}" data-answer="${key}" spellcheck="true" placeholder="${safe(placeholder)}">${safe(state.answer[key]||'')}</textarea>
      <div class="cl6-count" data-short="${count(key)<min}"><span data-count="${key}">${count(key)} words</span><span>Minimum: ${min} words</span></div></div>`;
  }
  function setup() {
    return header(defs[0].title,1,'Work in pairs or groups of three. Enter your names and your chosen final project topic. Use the Search option on the <a href="'+JOURNAL+'" target="_blank" rel="noopener noreferrer"><em>Research in Corpus Linguistics</em></a> website to find a research article related to your topic. You do not need to read the entire article from beginning to end. Work through the tasks in this lab and scan the relevant sections of the article to locate the information you need. Read those sections carefully.')+
      `<section class="cl6-info-group" aria-label="Students and research topic"><div class="cl6-duo">${input('name1','Student 1 — full name','',{required:true})}${input('name2','Student 2 — full name','',{required:true})}</div>`+
      (state.thirdStudent ? input('name3','Student 3 — full name','',{required:true})+`<button type="button" class="cl6-btn cl6-add-student" id="cl6-remove-student">− Remove student</button>` : `<button type="button" class="cl6-btn cl6-add-student" id="cl6-add-student">+ Add another student</button>`)+
      input('topic','Your final research topic (tentative)','',{required:true})+`</section><section class="cl6-info-group" aria-label="Article information">`+input('articleTitle','Article title','',{required:true})+
      input('articleUrl','Article URL','https://',{type:'url',required:true})+
      input('reference','APA reference (including DOI, if available)','Author(s). (Year). Title. Journal, volume(issue), pages. https://doi.org/...',{required:true})+
      input('doi','DOI (enter Not assigned if the article has no DOI)','https://doi.org/...',{required:true})+
      input('keywords','Keywords','Keywords listed in the article; separate with semicolons',{required:true})+
      `<p class="cl6-help">Bibliographic information can be pasted from the article. If no keywords are listed, enter “Not listed”.</p></section>`;
  }
  function articleTask(step) {
    const d=defs[step];
    const multi=d.fields.length>1;
    return header(d.title,step+1,multi?'Read the relevant sections of the article and complete both parts below.':d.fields[0].prompt)+
      (step===1?`<div class="cl6-integrity"><strong>Writing rule.</strong> Write your answers yourselves. You may paste individual words or short sentences into written answers (up to 120 characters and 20 words, on one line), including text in other scripts. Longer pastes are blocked and carry a <strong>50-point deduction</strong> (maximum 100). Pasting is allowed without restriction in names, search queries, settings, tool names, and URLs. Your progress is saved on this device. Contact your instructor if you need an accessibility accommodation.</div>`:'')+
      d.fields.map((f,i)=>(multi?`<section class="cl6-article-part"><h3>Part ${i+1}. ${safe(f.label)}</h3><p class="cl6-question">${safe(f.prompt)}</p>`:'')+
      writing(f.key,f.min,'Your answer')+(multi?'</section>':'')).join('');
  }
  function glossary() {
    return header('Glossary',7,`Identify <strong>10 distinct technical terms</strong> relevant to the selected article and your final project. You may use AI to look up definitions, but check that they are accurate and explain the terms in your own words. Each definition must contain at least ${GLOSSARY_MIN_WORDS} words. One or two clear sentences are usually enough; there is no maximum word limit. The writing rule still applies: only short, single-line pastes are permitted (up to 120 characters and 20 words). Longer pastes are blocked and carry the usual deduction.`)+
      state.glossary.map((g,i)=>`<section class="cl6-glossary-entry">
        <span class="cl6-glossary-number" aria-hidden="true">${i+1}</span>
        <div class="cl6-field cl6-glossary-term"><input id="cl6-term-${i}" data-glossary="term" data-index="${i}" value="${safe(g.term)}" placeholder="Enter term" aria-label="Term ${i+1}" autocomplete="off" required></div>
        <div class="cl6-field cl6-glossary-definition"><textarea id="cl6-definition-${i}" class="cl6-writing cl6-criterion-writing" data-glossary="definition" data-index="${i}" rows="3" placeholder="Enter definition" aria-label="Definition of term ${i+1}" required>${safe(g.definition)}</textarea></div>
      </section>`).join('');
  }
  function validation() {
    const issues=[];
    for(const [key,label] of [['name1','Student 1'],['name2','Student 2'],['topic','your final research topic (tentative)'],['articleTitle','article title'],['reference','APA reference'],['doi','DOI (or Not assigned)'],['keywords','keywords (or Not listed)']])
      if(!String(state[key]||'').trim())issues.push(`Task 1: enter ${label}.`);
    if(state.thirdStudent && !state.name3.trim())issues.push('Task 1: enter Student 3 or remove the additional student.');
    if(!isHttp(state.articleUrl))issues.push('Task 1: enter a valid article URL.');
    else if(!/^https?:\/\/ricl\.aelinco\.es\//i.test(state.articleUrl.trim()))issues.push('Task 1: enter an article URL from the Research in Corpus Linguistics website.');
    for(const [i,d] of defs.entries())for(const f of d.fields||[])
      if(count(f.key)<f.min)issues.push(`Task ${i+1} — ${f.label}: ${count(f.key)} / ${f.min} words.`);
    const seen=new Set();
    state.glossary.forEach((g,i)=>{
      const term=g.term.trim().toLocaleLowerCase();
      if(!term)issues.push(`Task 7: enter term ${i+1}.`);
      else if(seen.has(term))issues.push(`Task 7: term ${i+1} repeats an earlier term.`);
      if(term)seen.add(term);
      if(wordCount(g.definition)<GLOSSARY_MIN_WORDS)issues.push(`Task 7: definition ${i+1} requires at least ${GLOSSARY_MIN_WORDS} words (${wordCount(g.definition)} entered).`);
    });
    return issues;
  }
  function review() {
    const issues=validation();
    const wordTotal=fields.reduce((n,f)=>n+count(f.key),0)+state.glossary.reduce((n,g)=>n+wordCount(g.definition),0);
    const rows=[['Students',[state.name1,state.name2,state.name3].filter(x=>x.trim()).join(' / ')||'—'],['Your final research topic (tentative)',state.topic||'—'],['Article',state.articleTitle||'—'],['Written work',`${wordTotal} words`],['Glossary',`${state.glossary.filter(g=>g.term.trim()&&wordCount(g.definition)>=GLOSSARY_MIN_WORDS).length} / ${GLOSSARY_SIZE} entries`],['Paste deduction',`${pasteDeduction()} points (${state.pastes} recorded attempt${state.pastes===1?'':'s'})`]];
    const disabled=issues.length?'disabled':'';
    return header('Review and submission',8,'Check your work and download the completed report.')+
      `<div class="cl6-aux-heading">Report summary</div><div class="cl6-report-overview">${rows.map(([a,b])=>`<div class="cl6-review-row"><strong>${safe(a)}</strong><span>${safe(b)}</span></div>`).join('')}</div>`+
      `<h3>${issues.length?'Before submitting':'Report ready'}</h3>${issues.length?`<p class="cl6-incomplete">${issues.length} item${issues.length===1?'':'s'} need attention:</p><ul class="cl6-missing-list">${issues.map(x=>`<li>${safe(x)}</li>`).join('')}</ul>`:`<p class="cl6-complete">All required fields are complete.</p>`}`+
      `<h3>Download your work</h3><div class="cl6-final-buttons"><button type="button" class="cl6-btn cl6-btn-primary" id="cl6-download" ${disabled}>Download PDF report</button></div>`+
      `<p class="cl6-help">${issues.length?'You must complete all required items before downloading your PDF report. ':' '}After downloading, email the PDF to <strong>${safe(CONFIG.instructorEmail||'t.akishev@kimep.kz')}</strong> for grading.</p>`;
  }
  function render() {
    const step=state.step;
    work.innerHTML=step===0?setup():step===6?glossary():step===7?review():articleTask(step);
    $('#cl6-progress-label').textContent=`Task ${step+1} of ${defs.length} · ${defs[step].title}`;
    progress.setAttribute('aria-valuenow',String(step+1));
    $('#cl6-progress-bar').style.width=`${100*(step+1)/defs.length}%`;
    $('#cl6-back').disabled=step===0;
    $('#cl6-next').textContent=step===defs.length-1?'Back to start ↺':'Next →';
    $('#cl6-page-numbers').innerHTML=defs.map((_,i)=>
      `<button type="button" class="cl6-page-number${i===step?' is-current':''}" data-task-page="${i}" aria-label="Go to task ${i+1}" ${i===step?'aria-current="step"':''}>${i+1}</button>`
    ).join('');
    autosave();
  }
  let requestedFirstTask=1;
  function go(next) {
    state.step=Math.min(defs.length-1,Math.max(0,next));
    render();
    // Scroll after rendering and dialog focus changes, with the progress bar first.
    requestAnimationFrame(() => document.querySelector('.cl6-progress').scrollIntoView({behavior:'instant',block:'start'}));
  }
  function requestTask(next) {
    if(state.step===0 && next>0){requestedFirstTask=next;$('#cl6-start-confirm').showModal();return;}
    go(next);
  }
  $('#cl6-back').addEventListener('click',()=>requestTask(state.step-1));
  $('#cl6-next').addEventListener('click',()=>requestTask(state.step===defs.length-1?0:state.step+1));
  $('#cl6-page-numbers').addEventListener('click',event=>{
    const button=event.target.closest('[data-task-page]');
    if(button)requestTask(Number(button.dataset.taskPage));
  });
  $('#cl6-confirm-cancel').addEventListener('click',()=>$('#cl6-start-confirm').close());
  $('#cl6-confirm-continue').addEventListener('click',()=>{$('#cl6-start-confirm').close();go(requestedFirstTask);});

  function updateValue(el) {
    if(el.dataset.property)state[el.dataset.property]=el.value;
    else if(el.dataset.answer){
      const key=el.dataset.answer;
      state.answer[key]=el.value;
      const counter=work.querySelector(`[data-count="${key}"]`);
      const min=fields.find(f=>f.key===key).min;
      if(counter){counter.textContent=`${wordCount(el.value)} words`;counter.parentElement.dataset.short=String(wordCount(el.value)<min);}
    } else if(el.dataset.glossary)state.glossary[Number(el.dataset.index)][el.dataset.glossary]=el.value;
    autosave();
  }
  work.addEventListener('input',e=>{if(e.target.matches('input,textarea'))updateValue(e.target);});
  work.addEventListener('change',e=>{if(e.target.matches('input,textarea'))updateValue(e.target);});
  work.addEventListener('click',async e=>{
    const id=e.target.closest('button')?.id;
    if(id==='cl6-add-student'){
      state.thirdStudent=true;
      render();
      $('#cl6-name3').focus();
    } else if(id==='cl6-remove-student'){
      if(state.name3.trim() && !window.confirm('Remove the third student from this group?'))return;
      state.thirdStudent=false;
      state.name3='';
      render();
      $('#cl6-add-student').focus();
    } else if(id==='cl6-download')await downloadPdf();
  });
  // Short pastes in written answers are permitted, including foreign scripts.
  // Names, search queries, settings, tool names and URLs remain unrestricted.
  // Browser-side detection is a deterrent, not proof of misconduct.
  const MAX_PASTE_CHARS=120;
  const MAX_PASTE_WORDS=20;
  function pasteWarning(event) {
    const field=event.target;
    if(!(field instanceof Element) || !field.matches('textarea.cl6-writing'))return;
    const pasted=event.clipboardData?.getData('text/plain') ??
      event.dataTransfer?.getData('text/plain') ??
      (typeof event.data==='string' ? event.data : null);
    if(pasted===null)return;
    const text=String(pasted).trim();
    if(!text)return;
    const length=Array.from(text).length;
    const words=text.split(/\s+/u).length;
    const hasLineBreak=/[\r\n\u2028\u2029]/u.test(text);
    if(length<=MAX_PASTE_CHARS && words<=MAX_PASTE_WORDS && !hasLineBreak)return;
    event.preventDefault();
    const now=Date.now(); if(now-lastPasteAt<700)return; lastPasteAt=now;
    state.pastes++; state.pasteLog.push(new Date().toISOString()); autosave();
    const penaltyEl = $('#cl6-penalty');
    if (penaltyEl) penaltyEl.textContent = `Deduction: −${pasteDeduction()} points.`;
    toast(`Long paste blocked. −50 points. Remaining: ${remainingPoints()}/100. Attempt ${state.pastes} recorded.`);
  }
  work.addEventListener('paste',pasteWarning);
  work.addEventListener('drop',pasteWarning);
  work.addEventListener('beforeinput',e=>{if(e.inputType==='insertFromPaste' || e.inputType==='insertFromDrop')pasteWarning(e);});
  // Keep the task prompts and writing rule from being selected/copied casually.
  work.addEventListener('copy',e=>{
    const sel=window.getSelection();
    const rule=work.querySelector('.cl6-integrity');
    const coversRule=!!(rule && sel && sel.rangeCount && sel.getRangeAt(0).intersectsNode(rule));
    if(e.target.closest('.cl6-question, .cl6-integrity') || coversRule){
      e.preventDefault();
      toast('Please refer to the instructions on this page rather than copying them.');
    }
  });
  // Do not let visitors copy the static lab text with an ordinary browser copy command.
  // Keep students' own form entries selectable and copyable.
  document.addEventListener('copy', event => {
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('.cl6-page')) return;
    if (target.closest('input, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
  }, true);
  function reportName(){
    const shortName=(state.name1||'students').trim().replace(/[^\p{L}\p{N}]+/gu,'_').replace(/^_+|_+$/g,'').slice(0,42)||'students';
    return `LING3306_Lab6_${shortName}.pdf`;
  }
  async function pdfBlob(){
    if(!window.CL6Pdf || typeof window.CL6Pdf.build!=='function')throw new Error('PDF generator did not load. Reload the page and try again.');
    return window.CL6Pdf.build(state,{defs,filename:reportName()});
  }
  function readyToFinish() {
    const issues=validation();
    if(issues.length){toast('Complete the missing required fields first.');return false;}
    return true;
  }
  async function downloadPdf(){
    if(!readyToFinish() || busy)return;
    busy=true;
    const button=$('#cl6-download');
    if(button){button.disabled=true;button.textContent='Preparing PDF…';}
    try{
      const blob=await pdfBlob();
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=reportName();
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      toast(`PDF downloaded. Email it to ${CONFIG.instructorEmail||'t.akishev@kimep.kz'} for grading.`);
    }catch(e){
      toast(`Could not create PDF: ${e.message}`);
    }finally{
      busy=false;
      if(button){button.disabled=false;button.textContent='Download PDF report';}
    }
  }
  render();
})();

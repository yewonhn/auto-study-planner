/* FocusGrow preview ONLY. No server calls; real forms are reused. */
(() => {
    'use strict';
    const KEY = 'focusgrow-design-preview-plans-v1';
    let plans = [];
    try { const data = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(data)) plans = data; } catch (_) {}
    let active = null;
    const dayKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const today = () => dayKey(new Date());
    const dateAt = s => new Date(s+'T12:00:00');
    const dates = (start,end) => {
        if (!start || !end || start > end) return [];
        const a = [], d = dateAt(start), last = dateAt(end);
        for (; d <= last && a.length < 3661; d.setDate(d.getDate()+1)) a.push(dayKey(d));
        return a;
    };
    const distribute = (n, days) => Number.isSafeInteger(n) && n > 0 && days.length ? days.map((date,i) => ({date,amount:Math.floor(n/days.length)+(i<n%days.length?1:0),completed:false})).filter(d=>d.amount>0) : [];
    const el = (tag, cls, text) => { const node = document.createElement(tag); if(cls) node.className=cls; if(text!==undefined) node.textContent=text; return node; };
    const button = (label, fn, cls='') => { const b=el('button',cls,label); b.type='button'; b.addEventListener('click',fn); return b; };
    function persist(next) { plans=next; try { localStorage.setItem(KEY,JSON.stringify(plans)); } catch (_) { return false; } return true; }
    function mount(root, prefix) {
        active?.destroy(); active=null;
        const find = suffix => root.querySelector('#'+prefix+suffix);
        const page = find('GoalPage'), form = find('GoalForm'), section = find('MyPlansSection'), list = find('SavedPlanList'), newTab=find('NewPlanTab'), myTab=find('MyPlansTab');
        if (![page,form,section,list,newTab,myTab].every(Boolean)) { console.error('[Preview] goal HTML IDs missing:',prefix); const error=el('p','plan-empty','미리보기: 기존 목표 HTML에서 필수 요소를 찾지 못했어요. 콘솔을 확인해 주세요.'); root.prepend(error); return; }
        const grade=prefix.toUpperCase(), start=find('StartDate'), end=find('EndDate');
        if(!start || !end) return;
        const adult=grade==='ADULT';
        let excluded=new Set(), editing=null, month=dateAt(today());
        page.classList.add('preview-goal-page');
        section.classList.add('baby-retro-window','my-plans-window'); section.dataset.windowTitle='MY PLANS.EXE';
        const title=section.querySelector('.my-plans-header h3'); if(title) title.textContent='나의 학습 계획';
        else { const heading=el('h3','','나의 학습 계획'); section.prepend(heading); }
        const tabs=page.querySelector('.plan-tabs');
        newTab.textContent='+ 새 학습 계획'; newTab.type='button'; section.append(newTab);
        myTab.textContent='← 나의 학습 계획'; myTab.type='button'; form.before(myTab);
        // Keep original markup and field IDs; only reposition navigation controls.
        const msg=el('p','preview-plan-message'); msg.setAttribute('role','status'); form.prepend(msg);
        const listMsg=el('p','preview-plan-message'); list.before(listMsg);
        function say(text, isError=false) { const target=page.dataset.planMode==='list'?listMsg:msg; target.textContent=text; target.dataset.error=String(isError); }
        function fields() {
            if(adult) return [...form.querySelectorAll('.adult-goal-item')].map(item=>({subject:item.querySelector('.adult-goal-subject')?.value.trim()||'', name:item.querySelector('.adult-goal-name')?.value.trim()||'',amount:Number(item.querySelector('.adult-goal-amount')?.value),unit:item.querySelector('.adult-goal-unit')?.value||''}));
            return [{subject:find('Subject')?.value.trim()||'', name:find('GoalName')?.value.trim()||'',amount:Number(find('GoalAmount')?.value),unit:find('GoalUnit')?.value||''}];
        }
        const updateRemove=()=>form.querySelectorAll('.adult-remove-goal-btn').forEach(b=>{b.hidden=form.querySelectorAll('.adult-goal-item').length<=1;});
        function addAdult() {
            const container=find('GoalItems'), original=container?.querySelector('.adult-goal-item'); if(!original) return;
            const item=original.cloneNode(true); item.querySelectorAll('input,textarea').forEach(i=>i.value=''); item.querySelectorAll('select').forEach(i=>i.selectedIndex=0); container.append(item); updateRemove(); return item;
        }
        function reset() { form.reset(); editing=null; excluded.clear(); if(adult) [...form.querySelectorAll('.adult-goal-item')].slice(1).forEach(i=>i.remove()); updateRemove(); start.value=today(); end.value=today(); end.min=start.value; month=dateAt(start.value); if(find('GoalCancelBtn'))find('GoalCancelBtn').hidden=true; if(find('GoalSaveBtn'))find('GoalSaveBtn').textContent='SAVE'; msg.textContent=''; }
        function mode(saved) { page.dataset.planMode=saved?'list':'new'; section.hidden=!saved; form.hidden=saved; newTab.hidden=!saved; myTab.hidden=saved; if(tabs)tabs.hidden=true; if(find('AddSubjectBtn'))find('AddSubjectBtn').hidden=true; if(find('AddCategoryBtn'))find('AddCategoryBtn').hidden=true; page.scrollTop=0; form.scrollTop=0; if(saved) renderList(); else sync(); fit(); }
        function openNew(){reset();mode(false);}
        function renderList() {
            list.replaceChildren(); const data=plans.filter(p=>p.grade===grade);
            if(find('SavedPlanCount'))find('SavedPlanCount').textContent=`총 ${data.length}개`;
            if(!data.length)list.append(el('p','plan-empty','등록된 학습 계획이 없어요. 새 학습 계획을 만들어 보세요!'));
            data.forEach((p,i)=>{ const card=el('div','saved-plan-card'); card.append(el('h3','',`${String(i+1).padStart(2,'0')}. ${adult?p.category:p.goals[0].subject}`),el('p','saved-plan-date',`${p.startDate} ~ ${p.endDate}`)); p.goals.forEach(g=>card.append(el('p','',`${g.subject} · ${g.name} / ${g.amount}${g.unit}`))); const bar=el('progress');bar.max=100;bar.value=0;card.append(bar,el('p','saved-plan-detail','진행률 0% · 미리보기')); const details=el('div','saved-plan-days');details.hidden=true; p.goals.forEach(g=>g.dailyPlans.forEach(d=>details.append(el('div','daily-plan-item',`${d.date} · ${g.subject} ${d.amount}${g.unit}`)))); card.append(button('날짜별 계획 보기',()=>{details.hidden=!details.hidden;},'plan-detail-btn'),details); const actions=el('div','saved-plan-actions'); actions.append(button('수정',()=>edit(p)),button('삭제',()=>{if(confirm('이 미리보기 학습 계획을 삭제할까요?')){persist(plans.filter(x=>x.id!==p.id));renderList();}}));card.append(actions); list.append(card); });
        }
        function edit(p){reset();editing=p.id; start.value=p.startDate;end.value=p.endDate;end.min=start.value;excluded=new Set(p.excludedDates);month=dateAt(start.value); if(adult){find('Category').value=p.category; p.goals.forEach((g,i)=>{const item=i?addAdult():form.querySelector('.adult-goal-item'); item.querySelector('.adult-goal-subject').value=g.subject;item.querySelector('.adult-goal-name').value=g.name;item.querySelector('.adult-goal-amount').value=g.amount;item.querySelector('.adult-goal-unit').value=g.unit;});}else{const g=p.goals[0];find('Subject').value=g.subject;find('GoalName').value=g.name;find('GoalAmount').value=g.amount;find('GoalUnit').value=g.unit;} if(find('GoalSaveBtn'))find('GoalSaveBtn').textContent='수정 저장';mode(false);}
        function renderCalendar(){const mount=find('CalendarMount');if(!mount)return;mount.replaceChildren();if(!start.value||!end.value)return;const y=month.getFullYear(), m=month.getMonth();const header=el('div','plan-calendar-header');header.append(button('‹',()=>{month=new Date(y,m-1,1,12);renderCalendar();}),el('strong','',`${y}년 ${m+1}월`),button('›',()=>{month=new Date(y,m+1,1,12);renderCalendar();}));const week=el('div','calendar-weekdays');'일 월 화 수 목 금 토'.split(' ').forEach(t=>week.append(el('span','',t)));const grid=el('div','plan-calendar');for(let i=0;i<new Date(y,m,1).getDay();i++)grid.append(el('span','calendar-empty'));for(let i=1;i<=new Date(y,m+1,0).getDate();i++){const key=dayKey(new Date(y,m,i,12));const b=button(String(i),()=>{excluded.has(key)?excluded.delete(key):excluded.add(key);sync();},'calendar-day');b.disabled=key<start.value||key>end.value;b.classList.toggle('in-range',!b.disabled);b.classList.toggle('excluded',excluded.has(key));b.setAttribute('aria-pressed',String(excluded.has(key)));grid.append(b);} mount.append(header,week,grid);}
        function sync(){const all=dates(start.value,end.value);excluded=new Set([...excluded].filter(d=>all.includes(d)));const study=all.filter(d=>!excluded.has(d)); const set=(key,val)=>{if(find(key))find(key).textContent=val;};set('TotalDays',all.length+'일');set('ExcludedDays',excluded.size+'일');set('StudyDays',study.length+'일');set('DailyAmount',study.length?fields().filter(g=>g.amount>0).map(g=>`${g.name||'학습'}: 하루 평균 ${Number((g.amount/study.length).toFixed(2))}${g.unit}`).join(' / ')||'학습량을 입력해 주세요.':'학습량과 날짜를 입력해 주세요.');renderCalendar();}
        newTab.addEventListener('click',openNew);myTab.addEventListener('click',()=>{reset();mode(true);});find('GoalCancelBtn')?.addEventListener('click',()=>{reset();mode(true);});
        find('AddGoalBtn')?.addEventListener('click',e=>{e.preventDefault();addAdult();sync();});form.addEventListener('click',e=>{const remove=e.target.closest('.adult-remove-goal-btn');if(remove&&form.querySelectorAll('.adult-goal-item').length>1){e.preventDefault();remove.closest('.adult-goal-item').remove();updateRemove();sync();}});
        form.addEventListener('input',e=>{if(e.target===start){end.min=start.value;if(end.value<start.value)end.value=start.value;month=dateAt(start.value||today());}sync();}); form.addEventListener('change',sync);
        form.addEventListener('submit',e=>{e.preventDefault();if(page.dataset.planMode!=='new')return;const days=dates(start.value,end.value).filter(d=>!excluded.has(d)), goals=fields(),category=adult?(find('Category')?.value.trim()||''):'';if(!days.length||!goals.length||goals.some(g=>!g.subject||!g.name||!g.unit||!Number.isSafeInteger(g.amount)||g.amount<=0)||(adult&&!category)){say('과목, 목표, 학습량, 카테고리 및 날짜를 확인해 주세요.',true);return;}const next={id:editing||`${Date.now()}-${Math.random().toString(36).slice(2)}`,grade,category,startDate:start.value,endDate:end.value,excludedDates:[...excluded],goals:goals.map(g=>({...g,dailyPlans:distribute(g.amount,days)}))};const others=plans.filter(p=>p.id!==editing&&p.grade===grade);const norm=s=>s.trim().normalize('NFKC').toLowerCase();for(const g of next.goals)for(const d of g.dailyPlans)for(const p of others)for(const old of p.goals)if(old.dailyPlans.some(x=>x.date===d.date&&x.amount>0)&&(grade==='BABY'||(grade==='CHILD'&&norm(old.subject)===norm(g.subject)))){say(`${d.date}에는 이미 ${grade==='CHILD'?g.subject+' 과목의 ':''}학습 목표가 있어요.`,true);return;}const ok=persist(editing?plans.map(p=>p.id===editing?next:p):[...plans,next]);reset();mode(true);say(ok?'미리보기 학습 계획 저장 완료!':'임시 저장 완료 (브라우저 저장소 사용 불가)');});
        const toolbar=document.querySelector('#previewToolbar'), menu=document.querySelector('#previewBottomMenu');
        function fit(){if(!page.isConnected)return;const top=Math.max(page.getBoundingClientRect().top,toolbar?.getBoundingClientRect().bottom||0,0);const bottom=menu&&!menu.hidden?Math.min(window.innerHeight,menu.getBoundingClientRect().top):window.innerHeight;page.style.setProperty('--preview-goal-max',Math.max(100,Math.floor(bottom-top-12))+'px');}
        const observer=new ResizeObserver(fit);if(toolbar)observer.observe(toolbar);if(menu)observer.observe(menu);window.addEventListener('resize',fit);window.addEventListener('scroll',fit,{passive:true});
        active={destroy(){observer.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);},refresh:renderList,grade,mode};reset();mode(true);requestAnimationFrame(fit);
    }
    function clear(){ if(!confirm('미리보기 학습 계획만 모두 초기화할까요?'))return;persist([]);active?.refresh(); }
    function seed(){if(!active)return;const grade=active.grade;const base=new Date();const add=Array.from({length:8},(_,i)=>{const d=new Date(base);d.setDate(d.getDate()+100+i);const date=dayKey(d);return{id:`sample-${Date.now()}-${i}`,grade,category:'스크롤 테스트',startDate:date,endDate:date,excludedDates:[],goals:[{subject:'테스트 과목 '+(i+1),name:'스크롤 확인',amount:10,unit:'문제',dailyPlans:[{date,amount:10,completed:false}]}]};});persist([...plans,...add]);active.mode(true);}
    window.FocusGrowPreviewGoals={mount,clear,seed,unmount(){active?.destroy();active=null;}};
})();

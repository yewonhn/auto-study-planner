/* FocusGrow: integrated range + rest-day calendar. No network calls. */
(function (root) {
    'use strict';
    const key = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const at = s => new Date(s + 'T12:00:00');
    const today = () => key(new Date());
    const monthOf = s => { const d = at(s || today()); return new Date(d.getFullYear(),d.getMonth(),1,12); };
    const empty = () => ({startDate:'',endDate:'',excludedDates:[]});
    const span = (a,b) => !a || !b || a>b ? 0 : Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)+1;
    function select(state, date, bounds={}) {
        const {startDate:s,endDate:e,excludedDates:off=[]} = state;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(at(date).getTime()) || key(at(date))!==date) return state;
        if (!s || !e) {
            if ((bounds.min && date<bounds.min) || (bounds.max && date>bounds.max)) return state;
            if (!s) return {startDate:date,endDate:'',excludedDates:[]};
            if (date<s) return state;
            return {startDate:s,endDate:date,excludedDates:[]};
        }
        if (date<s || date>e) return state;
        if (off.includes(date)) return {...state,excludedDates:off.filter(d=>d!==date)};
        if (span(s,e)-off.length<=1) return state;
        return {...state,excludedDates:[...off,date].sort()};
    }
    function prepare(form,start,end,mount) {
        if (!form || !start || !end || !mount) throw Error('FocusGrow calendar: required fields missing');
        const bounds = {min:start.min || '',max:start.max || end.max || ''};
        const dateBox = start.closest('[data-window-title="CALENDAR.EXE"]') || start.closest('.plan-date-box');
        if (dateBox && !dateBox.contains(mount)) dateBox.hidden = true;
        const endBox = end.closest('.plan-date-box');
        if (endBox && !endBox.contains(mount)) endBox.hidden = true;
        for (const input of [start,end]) {
            input.type='hidden'; input.required=false; // keep IDs and values for existing submit logic
            const group=input.closest('.form-group');
            if(group && !group.contains(mount)) group.hidden=true;
        }
        const box=mount.closest('[data-window-title="DAY OFF.EXE"]') || mount.closest('.plan-calendar-box');
        if (box) {
            box.dataset.windowTitle='CALENDAR.EXE';
            box.classList.add('range-calendar-box');
            box.querySelectorAll('h3,p').forEach(n=>{if(!mount.contains(n)&&!n.contains(mount)) n.hidden=true;});
        }
        mount.classList.add('fg-range-calendar');
        return bounds;
    }
    const make=(tag,cls,text)=>{const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n;};
    const btn=(text,fn,cls)=>{const n=make('button',cls,text);n.type='button';n.addEventListener('click',fn);return n;};
    function render(mount,options) {
        const {startDate:s='',endDate:e='',excludedDates:off=[],month=monthOf(s),onChange,onMonth,bounds={}}=options;
        const state={startDate:s,endDate:e,excludedDates:off};
        const total=span(s,e), study=total-off.filter(d=>d>=s&&d<=e).length;
        const focused=mount.contains(document.activeElement)?document.activeElement?.dataset?.focusKey:null;
        const head=make('div','range-calendar-top');
        const instruction=make('p','range-calendar-instruction',!s?'시작일을 선택해 주세요.':!e?'종료일을 선택해 주세요.':'쉬고 싶은 날짜를 눌러 주세요.');
        instruction.setAttribute('aria-live','polite');
        const reset=btn('기간 재설정',()=>onChange(empty()),'range-reset');reset.disabled=!s;reset.dataset.focusKey='reset';head.append(instruction,reset);
        const period=make('div','range-calendar-period');
        period.append(make('span','',`시작일 ${s||'미선택'}`),make('span','',`종료일 ${e||'미선택'}`));
        const y=month.getFullYear(),m=month.getMonth();
        const nav=make('div','plan-calendar-header');
        const prev=btn('‹',()=>onMonth(new Date(y,m-1,1,12)));prev.setAttribute('aria-label','이전 달');prev.dataset.focusKey='prev';
        const next=btn('›',()=>onMonth(new Date(y,m+1,1,12)));next.setAttribute('aria-label','다음 달');next.dataset.focusKey='next';
        nav.append(prev,make('strong','',`${y}년 ${m+1}월`),next);
        const week=make('div','calendar-weekdays');'일 월 화 수 목 금 토'.split(' ').forEach(t=>week.append(make('span','',t)));
        const grid=make('div','plan-calendar');
        for(let i=0;i<new Date(y,m,1).getDay();i++)grid.append(make('span','calendar-empty'));
        for(let i=1;i<=new Date(y,m+1,0).getDate();i++) {
            const date=key(new Date(y,m,i,12));
            const inRange=Boolean(s&&e&&date>=s&&date<=e),isStart=date===s,isEnd=date===e,isOff=inRange&&off.includes(date);
            const b=btn(String(i),()=>{const result=select(state,date,bounds); if(result!==state)onChange(result);},'calendar-day');
            b.dataset.focusKey=date;
            b.classList.toggle('in-range',inRange);
            b.classList.toggle('range-start',isStart);b.classList.toggle('range-end',isEnd);b.classList.toggle('excluded',isOff);
            b.disabled=e?!inRange || (!isOff&&study<=1):Boolean((bounds.min&&date<bounds.min)||(bounds.max&&date>bounds.max)||(s&&date<s));
            const role=[isStart?'시작일':'',isEnd?'종료일':'',isOff?'휴식일':inRange?'학습일':''].filter(Boolean).join(', ');
            b.setAttribute('aria-label',`${date}${role?', '+role:''}`);b.setAttribute('aria-pressed',String(isStart||isEnd||inRange&&!isOff));
            if(e&&inRange&&!isOff&&study<=1)b.title='최소 하루의 학습일을 유지해야 해요.';
            grid.append(b);
        }
        const legend=make('div','range-calendar-legend');
        for(const [cls,label] of [['range-start','시작'],['range-end','종료'],['in-range','학습일'],['excluded','휴식일']]){const item=make('span','range-legend-item');item.append(make('i','range-swatch '+cls),make('span','',label));legend.append(item);}
        const info=make('p','range-calendar-count',e?`전체 ${total}일 · 학습 ${study}일 · 휴식 ${total-study}일`:'기간을 지정하면 학습일과 휴식일이 표시돼요.');
        info.setAttribute('aria-live','polite');
        mount.replaceChildren(head,period,nav,week,grid,legend,info);
        if(focused){const target=[...mount.querySelectorAll('[data-focus-key]')].find(n=>n.dataset.focusKey===focused&&!n.disabled);target?.focus({preventScroll:true});}
    }
    // React adapter; preview can load this same file without React.
    function Calendar(props) {
        const R=root.React;
        const ref=R.useRef(null), [month,setMonth]=R.useState(()=>monthOf(props.startDate));
        R.useEffect(()=>{setMonth(monthOf(props.startDate));},[props.startDate]);
        R.useEffect(()=>{if(ref.current)render(ref.current,{...props,month,onMonth:setMonth,onChange:props.onSelectRange});});
        return R.createElement('div',{className:'fg-range-calendar',ref});
    }
    root.FocusGrowRangeCalendar={select,span,empty,prepare,render,monthOf,today};
    root.FocusGrowCalendar=Calendar;
})(typeof window==='undefined'?globalThis:window);

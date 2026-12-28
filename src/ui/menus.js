const { showDramaFlag } = require('../domain/tags');
const { watchNumber } = require('../domain/viewings');

function cinemaMenus(root) {
  const doc = root.ownerDocument;
  const abort = new doc.defaultView.AbortController();
  let popup, owner;
  function close(focus = false) {
    popup?.remove();
    popup = null;
    owner?.setAttribute('aria-expanded','false');
    if(focus && owner?.isConnected) owner.focus({preventScroll:true});
    owner = null;
  }
  function open(control) {
    close();
    owner = control;
    owner.setAttribute('aria-expanded','true');
    popup = doc.createElement('div');
    popup.className='agPicker';
    popup.popover='auto';
    popup.setAttribute('role','dialog');
    popup.setAttribute('aria-label',control.getAttribute('aria-label') || control.title || '选择');
    (control.closest('dialog') || root).append(popup);
    popup.addEventListener('toggle',e=>{if(e.target===popup&&e.newState==='closed')close();});
    const choose = value => {
      const target=owner;
      close(true);
      if(target.value===value)return;
      target.value=value;
      target.dispatchEvent(new Event('input',{bubbles:true}));
      target.dispatchEvent(new Event('change',{bubbles:true}));
    };
    const button = (label,fn,selected=false) => {
      const b=doc.createElement('button');
      b.type='button';
      b.textContent=label;
      b.className=selected?'chosen':'';
      b.onclick=fn;
      return b;
    };
    if(control.matches('select')){
      const movieLinks = control.classList.contains('dbLinkSelect');
      if (movieLinks) popup.classList.add('dbLinkPicker');
      if(control.options.length<=6 && !movieLinks)popup.classList.add('agPickerCompact');
      const list=doc.createElement('div');
      list.className='agPickerList';
      list.setAttribute('role','listbox');
      let query='';
      function render(){
        list.replaceChildren();
        for(const option of control.options){
          if(!option.text.toLowerCase().includes(query))continue;
          const b=button(option.text,()=>choose(option.value),option.selected);
          if (control.classList.contains('libraryTagSelect')) showDramaFlag(b, option.value);
          if (movieLinks) {
            b.textContent = '';
            const mark = doc.createElementNS('http://www.w3.org/2000/svg','svg');
            mark.setAttribute('viewBox','0 0 32 32');
            mark.setAttribute('aria-hidden','true');
            mark.innerHTML = option.value
              ? '<rect x="5" y="5" width="22" height="22" rx="2"/><path d="M10 5v22M22 5v22M5 11h5m-5 10h5m12-10h5m-5 10h5M14 12l5 4-5 4z"/>'
              : '<rect x="5" y="7" width="22" height="18" rx="2"/><path d="M11 7v18M16 16h7m-3.5-3.5v7"/>';
            b.append(mark);
            const text = doc.createElement('span');
            text.className = 'dbLinkText';
            const parts = option.text.split(/\s+·\s+/);
            const name = doc.createElement('strong');
            name.textContent = parts.shift();
            text.append(name);
            const detail = doc.createElement('small');
            detail.textContent = parts.join(' · ') || (option.value ? '片库影片' : '新建片库记录');
            text.append(detail);
            b.append(text);
          }
          b.disabled=option.disabled;
          b.setAttribute('role','option');
          b.setAttribute('aria-selected',String(option.selected));
          list.append(b);
        }
        if(!list.children.length)list.textContent='没有匹配项';
      }
      if(control.options.length>9){
        const search=doc.createElement('input');
        search.type='search';
        search.placeholder='搜索选项';
        search.setAttribute('aria-label','搜索选项');
        search.oninput=()=>{query=search.value.trim().toLowerCase();render();};
        popup.append(search);
      }
      popup.append(list);
      render();
    } else if(control.type==='month') {
      let year=Number(control.value.slice(0,4)) || new Date().getFullYear();
      const header=doc.createElement('div');
      header.className='agPickerYear';
      const caption=doc.createElement('input');
      caption.type='number';
      caption.min=1000;
      caption.max=9999;
      caption.value=year;
      caption.setAttribute('aria-label','年份');
      const grid=doc.createElement('div');
      grid.className='agPickerMonths';
      function render(){
        caption.value=year;
        grid.replaceChildren();
        for(let m=1;m<=12;m++){
          const value=year+'-'+String(m).padStart(2,'0');
          grid.append(button(m+'月',()=>choose(value),control.value===value));
        }
      }
      header.append(button('‹',()=>{year=Math.max(1000,year-1);render()}),caption,button('›',()=>{year=Math.min(9999,year+1);render()}));
      caption.onchange=()=>{year=Math.max(1000,Math.min(9999,Number(caption.value)||year));render()};
      popup.append(header,grid);
      render();
    } else {
      popup.classList.add('agDatePicker');
      const min=control.min || '1000-01-01';
      const max=control.max || '9999-12-31';
      const now=new Date();
      const todayKey=String(now.getFullYear()).padStart(4,'0')+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
      const watched = control.watchDays;
      if (watched) popup.classList.add('watchCalendar');
      const initial=/^\d{4}-\d{2}-\d{2}$/.test(control.value) ? control.value : todayKey;
      let year=Number(initial.slice(0,4));
      let month=Number(initial.slice(5,7));
      let monthView=false;
      const head=doc.createElement('div');
      head.className='agDateHead';
      const grid=doc.createElement('div');
      grid.className='agDateGrid';
      const footer=doc.createElement('div');
      footer.className='agDateFooter';
      const key=(y,m,d)=>String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
      const inRange=value=>value>=min&&value<=max;
      const shift=n=>{
        const index=year*12+month-1+n*(monthView?12:1);
        year=Math.max(1000,Math.min(9999,Math.floor(index/12)));
        month=Math.max(1,Math.min(12,index-year*12+1));
        render();
      };
      function render(){
        head.replaceChildren();
        const prev=button('‹',()=>shift(-1));
        prev.setAttribute('aria-label',monthView?'上一年':'上个月');
        prev.disabled=year===1000&&(monthView||month===1);
        const title=button(year+'年'+month+'月',()=>{monthView=!monthView;render()});
        title.className='agDateTitle';
        title.setAttribute('aria-label','选择年月');
        const next=button('›',()=>shift(1));
        next.setAttribute('aria-label',monthView?'下一年':'下个月');
        next.disabled=year===9999&&(monthView||month===12);
        head.append(prev,title,next);
        grid.replaceChildren();
        grid.classList.toggle('agDateMonths',monthView);
        if(monthView){
          for(let m=1;m<=12;m++){
            const value=key(year,m,1).slice(0,7);
            const b=button(m+'月',()=>{month=m;monthView=false;render()},m===month);
            if (watched) {
              const total = [...watched].filter(v => v.startsWith(value)).length;
              if (total) b.textContent += ' · ' + total;
            }
            b.disabled=value+'-31'<min||value+'-01'>max;
            grid.append(b);
          }
        } else {
          for(const label of ['一','二','三','四','五','六','日']){
            const day=doc.createElement('span');day.textContent=label;day.className='agDateWeek';grid.append(day);
          }
          const first=(new Date(year,month-1,1).getDay()+6)%7;
          const days=new Date(year,month,0).getDate();
          for(let i=0;i<first;i++)grid.append(doc.createElement('span'));
          for(let d=1;d<=days;d++){
            const value=key(year,month,d);
            const b=button(String(d),()=>{
              if (!watched) return choose(value);
              control.toggleViewing(value);
              render();
              grid.querySelector('[aria-label="' + value + '"]')?.focus({preventScroll:true});
            },watched ? watched.has(value) : control.value===value);
            if (watched) {
              b.setAttribute('aria-pressed',String(watched.has(value)));
              b.classList.toggle('currentViewing',control.value === value);
              if (watched.has(value) || inRange(value)) {
                b.title = watched.has(value) ? '点击移除这次观影' : '点击添加观影记录';
              }
            }
            b.disabled=watched ? !watched.has(value) && !inRange(value) : !inRange(value) || !!control.watchMarks?.has(value);
            b.setAttribute('aria-label',value);
            if(value===todayKey)b.classList.add('today');
            grid.append(b);
          }
        }
        footer.replaceChildren();
        if (watched) {
          const log = doc.createElement('div');
          log.className = 'watchLog';
          const sorted = [...watched].sort();
          for (const [i, day] of sorted.entries()) {
            const jump = button(watchNumber(i + 1) + '    ' + day, () => {
              control.selectViewing(day);
              year = Number(day.slice(0, 4));
              month = Number(day.slice(5, 7));
              monthView = false;
              render();
            }, day === control.value);
            jump.setAttribute('aria-pressed', String(day === control.value));
            log.prepend(jump);
          }
          const hint = doc.createElement('div');
          hint.className = 'watchHint';
          hint.textContent = '点击日期添加或移除观影记录，点击刷次跳转';
          footer.append(hint, log);
          const current = log.querySelector('[aria-pressed=true]');
          if (current) {
            const alignCurrent = () => {
              if (!log.isConnected) return;
              const top = current.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
              log.scrollTop = top - (log.clientHeight - current.offsetHeight) / 2;
            };
            alignCurrent();
            requestAnimationFrame(alignCurrent);
          }
          return;
        }
        if(!control.required)footer.append(button('清除',()=>choose('')));
        const todayButton=button('今天',()=>choose(todayKey));
        todayButton.disabled=!inRange(todayKey);
        footer.append(todayButton);
      }
      popup.append(head,grid,footer);
      render();
    }
    popup.onkeydown=e=>{
      const keys=['ArrowDown','ArrowUp','Home','End'];
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
      if(!keys.includes(e.key)||e.target.matches('input'))return;
      e.preventDefault();
      const buttons=[...popup.querySelectorAll('button:not(:disabled)')];
      const i=buttons.indexOf(doc.activeElement);
      const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
      buttons[next]?.focus();
    };
    popup.showPopover();
    const r=control.getBoundingClientRect();
    const width=Math.min(Math.max(r.width,control.matches('select')?(popup.classList.contains('agPickerCompact')?150:240):control.type==='date'||control.watchDays?310:270),doc.defaultView.innerWidth-20);
    popup.style.width=width+'px';
    const h=popup.getBoundingClientRect().height;
    popup.style.left=Math.max(10,Math.min(r.left,doc.defaultView.innerWidth-width-10))+'px';
    popup.style.top=Math.max(10,Math.min(r.bottom+6,doc.defaultView.innerHeight-h-10))+'px';
    (popup.querySelector('input[type=search]') || (control.watchDays && popup.querySelector('.agDateGrid button.currentViewing')) ||
      popup.querySelector('button.chosen') || popup.querySelector('button'))?.focus();
  }
  function control(e){
    const target=e.target.closest('select,input[type=month],input[type=date],.watchDates');
    return target && !target.disabled && root.contains(target)?target:null;
  }
  root.addEventListener('pointerdown',e=>{
    const target=control(e);
    if(!target||e.button!==0)return;
    e.preventDefault();
    e.stopPropagation();
  },{capture:true,signal:abort.signal});
  root.addEventListener('click',e=>{
    const target=control(e);
    if(!target)return;
    e.preventDefault();
    e.stopPropagation();
    open(target);
  },{capture:true,signal:abort.signal});
  root.addEventListener('keydown',e=>{
    const target=control(e);
    if(!target||!['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key))return;
    e.preventDefault();
    e.stopPropagation();
    open(target);
  },{capture:true,signal:abort.signal});
  return ()=>{close();abort.abort()};
}

module.exports = { cinemaMenus };

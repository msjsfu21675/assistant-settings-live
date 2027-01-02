(() => {
  'use strict';
  const space = window.space;
  const $ = id => document.getElementById(id);
  const el = (tag,cls,value) => {
    const n = document.createElement(tag);
    if (cls) n.className=cls;
    if (value != null) n.textContent=value;
    return n;
  };
  const button = (name,fn,cls='') => {
    const node=el('button',cls,name);
    node.onclick=fn;
    return node;
  };
  const paths = {
    search:'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
    refresh:'M20 10a8 8 0 1 0-.9 6M20 4v6h-6',
    tune:'M3 6h2m4 0h12M3 12h11m4 0h3M3 18h4m4 0h10 M9 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    down:'M6 9l6 6 6-6', close:'M6 6l12 12M18 6L6 18',tick:'M4 12l5 5L20 6',
    codex:'M8 4h8l6 8-6 8H8l-6-8zM9 9l3 3-3 3m4 0h3',
    pi:'M3 9q1.5-4 4-4h14M9 5c0 5 0 10-3 14M16 5c-1 11-1 16 5 12',
    claude:'M12 2v20M2 12h20M3.34 7l17.32 10M7 3.34l10 17.32M3.34 17L20.66 7M7 20.66L17 3.34',
    chip:'M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1M9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
    bot:'M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2M12 3v4m-2-4h4M8 12v3m8-3v3'
  };
  const svg=(tag,attrs) => {
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const key in attrs) n.setAttribute(key,attrs[key]);
    return n;
  };
  function icon(name,size=16) {
    const n=el('i'),g=svg('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':name==='pi'?2.6:1.9,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
    g.append(svg('path',{d:paths[name]}));
    n.append(g);
    if (['codex','claude','pi'].includes(name)) n.style.color='var(--viz-series-'+({codex:1,claude:2,pi:4})[name]+')';
    return n;
  }
  document.querySelectorAll('[data-icon]').forEach(n=>n.replaceWith(icon(n.dataset.icon)));
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let portraits={};
  function avatar(id, fallback=false) {
    const n=el('span','avatar');
    n.setAttribute('aria-hidden','true');
    n.dataset.avatar=id;
    if(!fallback && portraits[id]){
      const image=el('img');
      n.classList.add('photo');
      image.alt='';
      image.draggable=false;
      image.onerror=()=>{
        n.replaceWith(avatar(id,true));
        message($('photoIssue'),'部分头像暂不可用，已显示默认头像。');
      };
      image.src=portraits[id];
      n.append(image);
      return n;
    }
    if(id==='ai-matrix'){
      n.classList.add('mira');
      return n;
    }
    // 未设置图片时显示默认头像。
    const code=[...id].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
    n.style.color='var(--viz-series-'+(1+code%6)+')';
    const g=svg('svg',{viewBox:'0 0 32 32',fill:'currentColor','aria-hidden':'true'});
    const rect=(x,y,w,h,r=1,fill='currentColor')=>g.append(svg('rect',{x,y,width:w,height:h,rx:r,fill}));
    const line=d=>g.append(svg('path',{d,fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round'}));
    const style=(code>>3)%4;
    if(style===0){line('M16 10V5');rect(13.5,2,5,5,2.5)}
    if(style===1){line('M10 12L7 5M22 12l3-7');rect(5,3,4,4,2);rect(23,3,4,4,2)}
    if(style===2){rect(9,5,14,6,3);rect(13,3,6,4,2)}
    if(style===3){line('M9 11V7h14v4');rect(12,4,8,4,2)}
    rect(1,15,5,8,2);rect(26,15,5,8,2);
    rect(4,9,24,18,style+4);
    rect(7,12,18,12,style+3,'var(--background)');
    if(code%5===2) line('M10 18l3-2m6 0 3 2');
    else {
      rect(10.5,15,3,5,1.5);
      if (code%4===1) line('M19 18h3'); else rect(18.5,15,3,5,1.5);
    }
    if (code%3===1) line('M15 21h2');
    n.append(g);
    return n;
  }
  let agents={};
  const agentName=key=>agents[key]||key||'默认';
  const agentIcon=key=>icon(['codex','claude','pi'].includes(key)?key:'bot',16);
  const levels={off:'关闭',minimal:'最低',low:'低',medium:'中',high:'高',xhigh:'超高',max:'最高',ultra:'极致'};
  const label=v=>levels[v]||v||'默认';
  const modelName=v=>v.modelName+(v.source?'（'+v.source+'）':'');
  function modelInfo(name,source){
    const n=el('span','modelInfo');
    n.append(el('span','pickLabel',name));
    if(source) n.append(el('small','',source));
    return n;
  }
  function meter(v){
    const n=el('span','effort');
    if(v) {
      const bars=el('i','bars');
      const count={off:0,minimal:1,low:1,medium:2,high:3,xhigh:4,max:4,ultra:4}[v];
      if(['xhigh','max','ultra'].includes(v)) bars.style.color='var(--viz-series-4)';
      if(v==='ultra') bars.style.color='var(--viz-series-2)';
      [4,7,10,14].forEach((h,i)=>{
        const b=el('b',count>i?'filled':'');
        b.style.height=h+'px';
        bars.append(b);
      });
      n.append(bars);
      n.title=v;
    }
    n.append(label(v));
    return n;
  }
  const why=e=>{
    if(e?.code==='viewer_read_only') return '观察成员只能查看。';
    if(e?.code==='needs_gesture') return '操作已超时，请重新点击。';
    if(e?.code==='not_granted') return '未获授权 '+(e.permission||'')+'，请联系管理员。';
    if(e?.code==='rate_limited') return '操作太频繁，请稍后重试。';
    if(e?.code==='not_allowed') return 'Mira 未授权此操作，请在插件权限中检查设置。';
    if(e?.code==='needs_consent') return '本机服务需要管理员授权。';
    return String(e?.message || e?.code || '读取失败，请重试。').replace(/profile:[\w-]+/gi,'自定义模型');
  };
  const selected=new Set(), rowDrafts=new Map();
  const fieldNames={agent:'Agent',model:'模型',effort:'思考强度'};
  let data=[], models=[], ready=false, loading=false, busy=false, canEdit=false, token='';
  let draft={}, agentFilter='', only=false, anchor='', available=Object.keys(levels);
  const differs=(a,patch)=>Object.keys(patch).some(key=>patch[key]!==a[key]);
  const changed=a=>selected.has(a.id)&&differs(a,draft);
  const chosen=()=>data.filter(a=>selected.has(a.id));
  const byId=id=>data.find(v=>v.id===id);
  const modelById=id=>models.find(v=>v.model===id);
  const visible=()=>{
    const q=$('query').value.trim().toLowerCase();
    return data.filter(a=>(!only||selected.has(a.id))&&(!agentFilter||a.agent===agentFilter)&&
      [a.name,a.modelName,a.source,a.group,a.agent,agentName(a.agent),a.id,a.effort,label(a.effort)].some(v=>String(v||'').toLowerCase().includes(q)));
  };
  const message=(node,msg)=>{node.hidden=!msg;node.textContent=msg||''};
  function showNotice(msg,error=false) {
    message($('notice'),msg);
    $('notice').className=error?'error':'';
    if(error) $('notice').append(' ',button('重试',reload,'link'));
  }
  function filters(){
    $('agents').replaceChildren();
    const keys=new Set([...Object.keys(agents),...data.map(a=>a.agent).filter(Boolean)]);
    if(!keys.has(agentFilter))agentFilter='';
    for(const key of ['', ...keys]) {
      const btn=button(key?agentName(key):'全部',()=>{agentFilter=key;filters();renderList()});
      btn.setAttribute('aria-pressed',agentFilter===key);
      if(key)btn.prepend(agentIcon(key));
      $('agents').append(btn);
    }
    const active=$('agents').querySelector('[aria-pressed=true]');
    if(active)$('agents').scrollLeft=active.offsetLeft-$('agents').offsetLeft-20;
  }
  function toggle(ids,on){
    if(busy)return;
    const count=ids.filter(id=>!selected.has(id)).length;
    if(on && count+selected.size>30){
      renderList();
      message($('editorError'),'每次最多选 30 个助手，请缩小选择范围。');
      return;
    }
    ids.forEach(id=>on?selected.add(id):selected.delete(id));
    message($('editorError'),'');
    if(!selected.size)only=false;
    renderList();
  }
  function renderList(){
    const rows=visible();
    $('total').textContent=data.length;
    $('list').replaceChildren();
    $('all').disabled=!ready||busy||!rows.length;
    $('allLabel').textContent=agentFilter||$('query').value||only?'全选当前 '+rows.length+' 个':'全选';
    const n=rows.filter(a=>selected.has(a.id)).length;
    $('all').checked=n>0 && n===rows.length;
    $('all').indeterminate=n>0 && n<rows.length;
    $('only').hidden=!selected.size;
    $('only').setAttribute('aria-pressed',only);
    $('only').textContent=only?'显示全部':'仅看已选';
    if(!rows.length){
      const empty=el('div','empty');
      empty.append(icon(data.length?'search':'bot',28),data.length?'没有符合条件的助手':'空间里还没有助手');
      if(data.length) empty.append(button('清除筛选',()=>{agentFilter='';$('query').value='';only=false;filters();renderList()},'link'));
      else empty.append('请在 Mira 成员页添加助手后刷新。');
      $('list').append(empty);
    }
    for(const a of rows){
      const row=el('div','grid member'+(selected.has(a.id)?' chosen':''));
      const who=el('label','who'),input=el('input');
      input.type='checkbox'; input.checked=selected.has(a.id); input.disabled=!ready||busy;
      input.setAttribute('aria-label','选择 '+a.name);
      input.onclick=ev=>{
        const i=rows.findIndex(m=>m.id===anchor),j=rows.indexOf(a);
        const ids=ev.shiftKey && i>=0?rows.slice(Math.min(i,j),Math.max(i,j)+1).map(r=>r.id):[a.id];
        const focused=document.activeElement===input && ev.detail===0;
        anchor=a.id;
        toggle(ids,input.checked);
        if(focused)$('list').children[j]?.querySelector('input')?.focus({preventScroll:true});
      };
      const title=el('strong','',a.name);
      title.title=a.name;
      who.append(input,avatar(a.id),title);
      const entry=rowDrafts.get(a.id), patch=entry?.patch||{};
      const agentKey=patch.agent||a.agent;
      const agent=el('span','agent');
      if(agentKey)agent.prepend(agentIcon(agentKey));
      agent.append(el('span','pickLabel',agentName(agentKey)));
      const target=modelById(patch.model);
      const model=modelInfo(patch.model?(target?.name||'已下线'):a.modelName,patch.model?target?.source:a.source);
      model.title=target?modelName({...target,modelName:target.name}):modelName(a);
      row.append(who);
      for(const [key,value] of Object.entries({agent,model,effort:meter(patch.effort||a.effort)})){
        const cell=el('div','rowField row-'+key);
        if(canEdit){
          const pick=button('',()=>choose(key,pick,a.id),'rowPick'+(patch[key]?' set':''));
          pick.setAttribute('aria-label',a.name+'：修改'+(key==='agent'?' ':'')+fieldNames[key]);
          pick.setAttribute('aria-haspopup','dialog');
          pick.setAttribute('aria-controls','dialog');
          pick.setAttribute('aria-expanded','false');
          pick.dataset.field=key;
          pick.title=key==='agent'?agentName(agentKey):key==='model'?model.title:'';
          pick.disabled=!ready||busy;
          pick.append(value,icon('down',12));
          cell.append(pick);
        }else cell.append(value);
        row.append(cell);
      }
      row.dataset.id=a.id;
      if(entry&&canEdit){
        const actions=el('div','rowActions line');
        const hint=el('span','hint');
        hint.setAttribute('role','status');
        const cancel=button('取消',()=>{rowDrafts.delete(a.id);renderList()},'plain');
        cancel.disabled=busy;
        const save=button(busy&&savingRow===a.id?'正在保存…':'保存',()=>apply(a.id),'primary');
        save.dataset.rowSave='';
        hint.dataset.rowHint='';
        actions.append(hint,cancel,save);
        row.append(actions);
      }
      if(changed(a)){
        const delta=el('span','delta');
        delta.append(el('span','to','改为'));
        if(draft.agent&&draft.agent!==a.agent)delta.append(el('span','',agentName(draft.agent)));
        if(draft.model&&draft.model!==a.model){
          const target=modelById(draft.model);
          delta.append(el('span','',target?modelName({...target,modelName:target.name}):'模型已下线'));
        }
        if(draft.effort&&draft.effort!==a.effort)delta.append(el('span','',label(draft.effort)));
        row.append(delta);
      }
      $('list').append(row);
    }
    edit();
  }

  const access=credit=>credit==='account'?'account':['credit','space'].includes(credit)?'platform':'both';
  function availableModels(targets,draft){
    return models.filter(m=>targets.length?targets.every(a=>{
      const agent=draft.agent||a.agent;
      return !agent || !!m.efforts[agent] && (access(a.credit)==='both'||m.access[agent]==='both'||m.access[agent]===access(a.credit));
    }):!draft.agent||m.efforts[draft.agent]);
  }
  function availableLevels(targets,draft){
    const lists=(targets.length?targets:[{}]).map(a=>{
      const model=modelById(draft.model||a.model), agent=draft.agent||a.agent;
      if(!model)return null;
      return agent?model.efforts[agent]:Object.values(model.efforts).flat();
    });
    return available.filter(e=>lists.every(l=>!l||l.includes(e)));
  }
  function issueFor(people,draft){
    if(draft.agent&&!agents[draft.agent])return '目录已更新，请重新选择 Agent。';
    const scope=people.length===1?'当前助手':'全部助手';
    if(draft.model&&!availableModels(people,draft).includes(modelById(draft.model)))return '所选模型不适用于'+scope+'，请重新选择模型。';
    if(draft.effort&&!availableLevels(people,draft).includes(draft.effort))return '所选思考强度不适用于'+scope+'，请重新选择。';
    for(const a of people.filter(a=>differs(a,draft))){
      const agent=draft.agent||a.agent, id=draft.model||a.model, model=modelById(id);
      if(!id)return a.name+' 尚未指定模型，请同时选择模型。';
      const allowed=model?.efforts[agent];
      if(id&&!allowed)return a.name+' 的模型不适用于当前 Agent，请同时选择模型。';
      if(id&&access(a.credit)!=='both'&&model.access[agent]!=='both'&&model.access[agent]!==access(a.credit))return a.name+' 的额度来源不支持该模型。';
      const effort=draft.effort||a.effort;
      if(allowed&&effort&&!allowed.includes(effort))return a.name+' 的思考强度不适用，请同时选择强度。';
    }
    return '';
  }
  function rowIssue(a,entry){
    return ['name','agent','model','effort','credit'].some(key=>a[key]!==entry.original[key])
      ?'配置已更新，请取消后重新编辑。':issueFor([a],entry.patch);
  }
  function edit(){
    const people=chosen(),count=people.length;
    for(const row of $('list').querySelectorAll('[data-id]')){
      const a=byId(row.dataset.id),entry=rowDrafts.get(row.dataset.id), save=row.querySelector('[data-row-save]');
      if(!save||!a||!entry)continue;
      const issue=rowIssue(a,entry);
      save.disabled=!ready||!canEdit||!token||busy||loading||!!issue||!differs(a,entry.patch);
      row.querySelector('[data-row-hint]').textContent=issue||entry.error||'';
    }
    const hasPatch=Object.keys(draft).length>0;
    const model=modelById(draft.model);
    const wide=window.matchMedia('(min-width:890px)').matches;
    $('count').textContent='已选 '+count+' 个';
    $('clear').disabled=busy||(!count&&!hasPatch);
    $('targetAgent').textContent=draft.agent?agents[draft.agent]||'已下线':'保持原值';
    $('targetModel').replaceChildren(model?modelInfo(model.name,model.source):draft.model?'已下线':'保持原值');
    $('targetLevel').textContent=draft.effort?label(draft.effort):'保持原值';
    for(const [id,key] of [['pickAgent','agent'],['pickModel','model'],['pickLevel','effort']]) {
      $(id).disabled=!ready||busy||!data.length;
      $(id).classList.toggle('set',!!draft[key]);
    }
    $('summary').replaceChildren();
    if(wide && count){
      for(const a of people.slice(0,4)) $('summary').append(el('span','',a.name));
      if(count>4)$('summary').append('等 '+count+' 个助手');
    }
    const issue=issueFor(people,draft);
    const changes=people.filter(changed).length;
    const hint=!ready?'':issue||(!count?(wide?'勾选助手，再设置要修改的项目。':''):!hasPatch?'只设置需要更改的项目，其余保持原值。':!changes?'所选配置与原值相同。':'');
    $('hint').textContent=hint;
    $('apply').hidden=!canEdit;
    $('apply').disabled=!ready||!token||!changes||!!issue||busy||loading;
    $('apply').textContent=busy?'正在保存…':loading&&changes?'正在读取最新配置…':changes&&!issue?'应用修改（'+changes+'）':'应用修改';
    $('refresh').disabled=busy||loading;
  }
  const dialog=$('dialog'),content=$('content'),buttons=$('buttons');
  let picker=null, savingRow='';
  const triggerIds={agent:'pickAgent',model:'pickModel',effort:'pickLevel'};
  function dismiss(){
    if(busy||!dialog.open||dialog.classList.contains('closing'))return;
    if(!picker){dialog.close();return}
    dialog.classList.add('closing');
    picker.trigger.setAttribute('aria-expanded','false');
    const finish=()=>{if(dialog.classList.contains('closing'))dialog.close()};
    const motion=dialog.getAnimations?.().find(a=>a.animationName==='picker-out');
    if(motion)motion.finished.then(finish,finish);else finish();
  }
  function open(title,filter=false){

    $('dialogTitle').textContent=title;
    $('findBox').hidden=!filter;
    $('find').value='';
    $('find').oninput=null;
    content.replaceChildren();
    buttons.replaceChildren();
    message($('problem'),'');
    if(!dialog.open) dialog.showModal();
    if(filter)$('find').focus();
    content.scrollTop=0;

  }
  function choose(key,trigger=$(triggerIds[key]),id=''){
    const model=key==='model',original=id?byId(id):null;
    const patch=()=>id?(rowDrafts.get(id)?.patch||{}):draft;
    const targets=()=>id?[byId(id)].filter(Boolean):chosen();
    dialog.dataset.picker=key;
    trigger.setAttribute('aria-expanded','true');
    const title='选择'+(key==='agent'?' ':'')+fieldNames[key];
    open(id?original.name+' · '+title:title,model);
    const collapsed=new Set();
    function entry(value,children,parent=content){
      const btn=button('',()=>{
        if(id){
          const a=byId(id);
          if(!a||!ready||!canEdit){dismiss();return}
          const current=rowDrafts.get(id)||{original,patch:{}};
          if(value&&value!==current.original[key])current.patch[key]=value;
          else delete current.patch[key];
          current.error='';
          if(Object.keys(current.patch).length)rowDrafts.set(id,current);
          else rowDrafts.delete(id);
        }else{
          if(value) draft[key]=value; else delete draft[key];
          message($('editorError'),'');
        }
        renderList();
        dismiss();
      },'option');
      const active=(patch()[key]||'')===value;
      btn.setAttribute('aria-pressed',active);
      btn.append(...children);
      if(active){const tick=icon('tick');tick.className='tick';btn.append(tick)}
      parent.append(btn);
    }
    const draw=(keepPosition=false)=>{
      const scroll=content.scrollTop;
      content.replaceChildren();
      const q=$('find').value.trim().toLowerCase();
      const people=targets(), values=patch();
      if(id&&(!people.length||!canEdit)){
        content.append(el('p','empty','当前助手已不可编辑。'));
        return;
      }
      if(!q)entry('',['保持原值']);
      if(model){
        const allowed=availableModels(people,values).filter(m=>[m.name,m.source,m.group].join(' ').toLowerCase().includes(q));
        const current=new Set(people.map(a=>a.model));
        const groups=new Map();
        const custom=m=>m.model.startsWith('profile:');
        for(const m of allowed.sort((a,b)=>Number(custom(b))-Number(custom(a)))){
          if(!groups.has(m.group))groups.set(m.group,[]);
          groups.get(m.group).push(m);
        }
        let index=0;
        for(const [name,items] of groups){
          const group=el('div','modelGroup'),panel=el('div','groupBody'),inner=el('div','groupInner');
          const heading=button('',()=>{
            if(collapsed.has(name))collapsed.delete(name);else collapsed.add(name);
            expand(!collapsed.has(name));
          },'group');
          panel.id='options-'+(++index);
          heading.setAttribute('aria-controls',panel.id);
          heading.append(icon('down',15),el('span','groupName',name),el('span','amount',items.length));
          function expand(value){
            heading.setAttribute('aria-expanded',value);
            panel.inert=!value;
          }
          expand(!collapsed.has(name));
          for(const m of items){
            const children=[icon('chip',16),el('span','itemName',m.name)];
            if(m.source && m.source!==name)children.push(el('small','',m.source));
            if(current.has(m.model))children.push(el('span','inUse','使用中'));
            entry(m.model,children,inner);
          }
          panel.append(inner);
          group.append(heading,panel);
          content.append(group);
        }
        if(!allowed.length)content.append(el('p','empty',q?'没有匹配的模型':id?'没有可用的模型，请检查该助手的 Agent 和额度来源。':'没有共同可用的模型，请先统一 Agent 或分批修改。'));
      }else if(key==='agent'){
        for(const k in agents)entry(k,[agentIcon(k),agents[k]]);
        if(!Object.keys(agents).length)content.append(el('p','empty','目录中还没有可用的 Agent。'));
      }else{
        const choices=availableLevels(people,values);
        for(const k of choices)entry(k,[meter(k),el('small','',k)]);
        if(!choices.length)content.append(el('p','empty',id?'没有可用的思考强度。':'没有共同可用的思考强度。'));
      }
      content.scrollTop=keepPosition?scroll:0;
    };
    $('find').oninput=()=>{collapsed.clear();draw()};
    picker={trigger,id,key,redraw:()=>draw(true)};
    draw();
    reload('picker');
  }

  async function service(tool,args){
    const result=await space.service.call('assistant',tool,args);
    let payload=result?.structuredContent||result;
    if(!result?.structuredContent&&result?.content?.[0]?.text){
      const raw=result.content[0].text;
      try{payload=JSON.parse(raw)}
      catch{throw new Error(result.isError?raw:'Mira 返回了无法解析的配置。')}
    }
    if(result?.isError||payload?.ok!==true){
      throw new Error(payload?.message||'本机助手服务未完成操作，请刷新后重试。');
    }
    return payload;
  }

  // 头像不参与写入校验，独立加载，避免大图拖慢模型菜单。
  let imageBatch=0, versions={};
  async function loadPortraits(){
    const batch=++imageBatch;
    const viewToken=token;
    const rows=data.filter(a=>a.hasAvatar!==false);
    const old=portraits,prevVersions=versions;
    portraits={};
    versions={};
    for(const a of data) {
      const version=a.avatarVersion+'-'+reducedMotion.matches;
      if(a.hasAvatar&&old[a.id]&&prevVersions[a.id]===version){
        portraits[a.id]=old[a.id];
        versions[a.id]=version;
      }else if(old[a.id]){
        for(const node of document.querySelectorAll('[data-avatar]')){
          if(node.dataset.avatar===a.id)node.replaceWith(avatar(a.id,true));
        }
      }
    }
    let errors=0;
    async function next(){
      while(rows.length&&batch===imageBatch){
        const a=rows.shift();
        if(portraits[a.id])continue;
        let src;
        try{
          let offset=0,bytes='',type;
          do {
            const part=await service('read_avatar',{token:viewToken,id:a.id,offset});
            if(batch!==imageBatch)return;
            if(!['gif','png','jpeg','webp'].includes(part.type)||!part.part||part.next&&part.next<=offset)throw new Error();
            type=part.type;
            bytes+=part.part;
            offset=part.next;
          }while(offset);
          src='data:image/'+type+';base64,'+bytes;
        }catch{src=null}
        if(batch!==imageBatch)return;
        if(!src&&a.hasAvatar)errors++;
        if(src&&reducedMotion.matches){
          try{
            const img=new Image();
            img.src=src;
            await img.decode();
            const canvas=el('canvas');
            canvas.width=canvas.height=80;
            canvas.getContext('2d').drawImage(img,0,0,80,80);
            src=canvas.toDataURL();
          }catch{errors++;src=null}
        }
        if(batch!==imageBatch)return;
        if(src===portraits[a.id])continue;
        portraits[a.id]=src;
        if(src)versions[a.id]=a.avatarVersion+'-'+reducedMotion.matches;
        for(const node of document.querySelectorAll('[data-avatar]')){
          if(node.dataset.avatar===a.id)node.replaceWith(avatar(a.id));
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(3,rows.length)},next));
    if(batch===imageBatch)message($('photoIssue'),errors?'部分头像暂不可用，已显示默认头像。':'');
  }

  let lastRead=0, lastView='', refreshAfterRead=false;
  function time(){
    return new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
  }
  function pickerLoading(){
    if(!picker||!dialog.open)return;
    buttons.replaceChildren();
    if(loading)buttons.append(el('small','updating','正在检查最新选项…'));
  }
  async function reload(reason='manual'){
    if(busy||!space)return;
    if(loading){
      if(reason==='foreground')refreshAfterRead=true;
      pickerLoading();
      return;
    }
    // 聚焦和可见事件常在同一帧发生，合并同一轮自动刷新。
    if(reason==='foreground'&&ready&&Date.now()-lastRead<600)return;
    if(reason==='picker'&&ready&&Date.now()-lastRead<1800)return;
    loading=true;
    $('stamp').removeAttribute('data-live');
    $('stamp').textContent='读取中…';
    $('list').setAttribute('aria-busy',true);
    pickerLoading();
    edit();
    try{
      const [me,state]=await Promise.all([space.me(),service('read_settings',{})]);
      if(!Array.isArray(state.rows)||!Array.isArray(state.models)||!state.agentNames){
        throw new Error('缺少助手或模型数据，请重试。');
      }
      const canWrite=!!(me.canWrite&&['owner','admin'].includes(me.role)&&state.canEdit);
      const view=JSON.stringify([state.rows,state.models,state.agentNames,state.levels,canWrite]);
      const different=!ready||view!==lastView;
      lastView=view;
      data=state.rows;
      models=state.models;
      available=Array.isArray(state.levels)?state.levels:Object.keys(levels);
      agents=state.agentNames;
      token=state.token;
      canEdit=canWrite;
      for(const id of rowDrafts.keys())if(!canEdit||!byId(id))rowDrafts.delete(id);
      const notes=[];
      if(!canEdit)notes.push('当前仅可查看和预览。只有空间所有者或管理员可保存修改。');
      if(Array.isArray(state.warnings))notes.push(...state.warnings.map(w=>why(typeof w==='string'?{message:w}:w)));
      if(!state.models.length)notes.push('没有可用的模型，请检查 Mira 的模型设置。');
      const removed=[...selected].filter(id=>!byId(id));
      if(removed.length){
        removed.forEach(id=>selected.delete(id));
        if(!selected.size)only=false;
        notes.push('名单有变化，已取消选择不再可用的助手。');
      }
      ready=true;
      if(different){
        filters();
        renderList();
        if(picker&&dialog.open)picker.redraw();
      }
      if(picker&&dialog.open)message($('problem'),'');
      showNotice(notes.join(' '));
      $('stamp').textContent=time()+' 已更新';
      $('stamp').setAttribute('data-live','');
      lastRead=Date.now();
      if(different||reason!=='picker')loadPortraits().catch(e=>message($('photoIssue'),why(e)));
    }catch(e){
      ready=false;
      token='';
      $('stamp').textContent='读取失败';
      if(picker&&dialog.open)message($('problem'),why(e));
      showNotice(why(e),true);
      if(!data.length)$('list').replaceChildren(el('div','empty','无法读取助手设置'));
      else renderList();
    }finally{
      loading=false;
      pickerLoading();
      $('list').setAttribute('aria-busy',false);
      edit();
      if(refreshAfterRead){
        refreshAfterRead=false;
        if(!document.hidden&&ready)reload('foreground');
      }
    }
  }

  function showResults(people,rows,single){
    let updated=0,skipped=0,failed=0;
    open('保存结果');
    const summary=el('p');
    content.append(summary);
    for(const a of people){
      const item=rows.find(r=>r.id===a.id);
      const label=({updated:'已保存',unchanged:'已一致',failed:'未保存',skipped:'已跳过'})[item?.status]||'未确认';
      const success=item?.status==='updated'||item?.status==='unchanged';
      if(success){
        if(!single)selected.delete(a.id);
        if(item.status==='updated')updated++;
        else skipped++;
      }else failed++;
      const row=el('div','panelRow'), header=el('div','line');
      header.append(avatar(a.id),el('strong','',a.name),el('span',success?'label':'label bad',label));
      row.append(header);
      if(!success||item.reason)row.append(el('p','',why({message:item?.reason||'没有收到完整结果，请检查助手设置。'})));
      content.append(row);
    }
    summary.textContent='已保存 '+updated+' 个'+(skipped?'，'+skipped+' 个已一致':'')+(failed?'，'+failed+' 个未保存或未确认':'')+'。';
    if(!single){
      if(!failed){draft={};selected.clear()}
      else for(const id of selected)if(!people.some(a=>a.id===id))selected.delete(id);
      only=false;
    }
    buttons.append(button('完成',dismiss,'primary'));
  }

  async function apply(id=''){
    const a=id?byId(id):null, entry=id?rowDrafts.get(id):null;
    if(!ready||loading||busy||!canEdit||!token||id&&(!entry||!a))return;
    const targets=id?[a]:chosen(), patch=id?entry.patch:draft;
    const people=targets.filter(a=>differs(a,patch));
    if(!people.length||(id?rowIssue(a,entry):issueFor(targets,patch)))return;
    busy=true;
    savingRow=id;
    const args={token,ids:people.map(a=>a.id),patch:{...patch}};
    if(entry)entry.error='';else message($('editorError'),'');
    try{
      // 从点击直接调用，交给 Mira 提示并校验写入授权。
      const result=service('apply_settings',args);
      renderList();
      const response=await result;
      const rows=Array.isArray(response.results)?response.results:[];
      if(entry){
        const item=rows.find(r=>r.id===id);
        if(item?.status==='updated'||item?.status==='unchanged')rowDrafts.delete(id);
        else entry.error=why({message:item?.reason||'没有收到完整结果，请检查助手设置。'});
      }
      if(!entry||!entry.error)showResults(people,rows,!!entry);
    }catch(e){
      if(entry)entry.error=why(e);else message($('editorError'),why(e));
    }finally{
      busy=false;
      savingRow='';
      token='';
      renderList();
      await reload('afterSave');
    }
  }

  $('refresh').onclick=()=>reload();
  $('query').oninput=()=>{if(ready)renderList()};
  $('all').onchange=()=>toggle(visible().map(a=>a.id),$('all').checked);
  $('only').onclick=()=>{only=!only;agentFilter='';$('query').value='';filters();renderList()};
  $('clear').onclick=()=>{selected.clear();draft={};only=false;anchor='';message($('editorError'),'');renderList()};
  $('apply').onclick=()=>apply();
  for(const [key,id] of Object.entries(triggerIds)){
    $(id).onclick=()=>choose(key);
    $(id).setAttribute('aria-expanded','false');
    $(id).setAttribute('aria-controls','dialog');
  }
  $('close').onclick=dismiss;
  dialog.oncancel=ev=>{ev.preventDefault();dismiss()};
  dialog.onclick=ev=>{
    if(ev.target!==dialog||!picker)return;
    const r=dialog.getBoundingClientRect();
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dismiss();
  };
  dialog.onclose=()=>{
    picker?.trigger.setAttribute('aria-expanded','false');
    if(picker?.id){
      const row=[...$('list').children].find(node=>node.dataset.id===picker.id);
      row?.querySelector('[data-field="'+picker.key+'"]')?.focus({preventScroll:true});
    }
    picker=null;
    dialog.classList.remove('closing');
    delete dialog.dataset.picker;
  };
  filters();
  if(!space?.service?.call){
    showNotice('请在 Mira 的插件页面中打开「助手模型管理」。');
    $('list').replaceChildren(el('div','empty','尚未连接本机服务'));
    $('list').setAttribute('aria-busy',false);
    $('stamp').textContent='未连接';
    $('refresh').disabled=true;
    return;
  }
  function foreground(){
    if(!document.hidden&&!busy)reload('foreground');
  }
  window.addEventListener('focus',foreground);
  document.addEventListener('visibilitychange',foreground);
  space.ui.onVisible?.(visible=>{if(visible)foreground()});
  reducedMotion.addEventListener('change',()=>loadPortraits().catch(e=>message($('photoIssue'),why(e))));
  window.matchMedia('(min-width:890px)').onchange=edit;
  reload('initial');
})();

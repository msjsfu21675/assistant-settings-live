import {randomUUID} from 'node:crypto';
import {connect,avatarPart} from './host.mjs';

const makers={openai:'OpenAI',anthropic:'Anthropic',google:'Google',deepseek:'DeepSeek',minimax:'MiniMax',moonshot:'Moonshot AI',zhipu:'智谱',xiaomi:'小米',xai:'xAI'};
const standard=['off','minimal','low','medium','high','xhigh','max','ultra'];
const fields=['agent','model','effort'];
const uid=a=>a.uid||('ai-'+a.id);
const validKey=k=>typeof k==='string' && /^[a-zA-Z0-9_.:-]{1,128}$/.test(k) && !(k in Object.prototype);
const pick=a=>({agent:a.agent||'',model:a.model||'',effort:a.effort||''});
const eq=(a,b)=>fields.every(k=>(a[k]||'')===(b[k]||''));
const check=(value,msg)=>{if(!value)throw new Error(msg)};
const methodOf=m=>m.availableOn==='own'?'自有':m.availableOn==='platform'?'平台':'通用';
const effortIds=list=>Array.isArray(list)?list.filter(e=>e&&!e.unavailable).map(e=>typeof e==='string'?e:e.id).filter(validKey):[];
function available(c,m){
  const route=c.routeByModel?.[m.id];
  if (route==='relay' || m.tier==='builtin' || m.availableOn==='platform')return 'platform';
  if (m.id.startsWith('profile:') || route==='direct' || route==='local' || c.ownOnlyModels?.includes(m.id) || m.availableOn==='own')return 'account';
  return 'both';
}
function label(m){
  const custom=m.id.startsWith('profile:');
  const provider=m.providerName||m.provider||'';
  const name=(m.label&&!m.label.startsWith('profile:'))?m.label:custom?'自定义模型':m.id;
  const source=provider || (custom?'自定义':methodOf(m)) + (m.id.includes('[1m]')?' · 1M':'');
  return {name,source,group:m.groupName||provider||makers[m.maker]||m.maker||source};
}

async function load(host){
  const [directory,roster]=await Promise.all([host.agents(),host.roster()]);
  const agents=directory.filter(a=>validKey(a.id));
  const warnings=[],agentNames={},models=new Map(),levels=new Set();
  const catalogs=await Promise.allSettled(agents.map(a=>host.menu(a.id)));
  for (const [i,{id,label:agentLabel}] of agents.entries()){
    const result=catalogs[i];
    if(result.status!=='fulfilled'){
      warnings.push((agentLabel||id)+' 的模型目录暂不可用。');
      continue;
    }
    agentNames[id]=agentLabel||id;
    const c=result.value;
    for(const m of c.models){
      if (!m?.id || m.unavailable)continue;
      if (!models.has(m.id))models.set(m.id,{model:m.id,...label(m),access:{},efforts:{}});
      const entry=models.get(m.id);
      entry.access[id]=available(c,m);
      entry.efforts[id]=effortIds(c.effortByModel?.[m.id]??c.effort);
      for(const v of entry.efforts[id])levels.add(v);
    }
  }
  if(!models.size)warnings.push('未获取到可用模型，请检查本机模型设置。');
  const rows=roster.assistants.map(a=>{
    const m=models.get(a.model);
    return {id:uid(a),assistantId:a.id,name:a.name||a.id,...pick(a),credit:a.credit||'auto',
      modelName:m?.name||(a.model?'当前模型未在菜单中':'默认模型'),source:m?.source||'',group:m?.group||'',
      hasAvatar:!!a.avatar,avatarVersion:a.avatar?.slice(0,16)||'',face:a.face||''};
  });
  const ordered=[...new Set([...standard,...levels])].filter(v=>levels.has(v));
  const view={ok:true,token:randomUUID(),canEdit:roster.canEdit===true,rows,agentNames,levels:ordered,models:[...models.values()],warnings};
  return {view,models,roster};
}

function validatePatch(request){
  const {ids,patch}=request;
  check(Array.isArray(ids)&&ids.length>=1&&ids.length<=30&&new Set(ids).size===ids.length&&ids.every(v=>typeof v==='string'&&v.startsWith('ai-')),'每批选择 1 至 30 个不同的助手。');
  check(patch && typeof patch==='object' && !Array.isArray(patch) && Object.keys(patch).length,'请选择要修改的设置。');
  for (const [key,value] of Object.entries(patch)){
    check(fields.includes(key) && typeof value==='string' && value.trim() && value.length<=400 && !/[\x00-\x1f]/.test(value),'修改内容无效。');
  }
}
function compatible(goal,credit,settings){
  if (!settings.view.agentNames[goal.agent])return '此 Agent 当前不可用。';
  if (!goal.model) return '请明确选择目标模型。';
  const m=settings.models.get(goal.model);
  if (!m?.efforts[goal.agent])return '模型不在目标 Agent 当前的可用菜单中。';
  if (goal.effort && !m.efforts[goal.agent].includes(goal.effort))return '当前模型不支持这一思考强度。';
  const access=m.access[goal.agent];
  if ((credit==='account' && access==='platform')||(['space','credit'].includes(credit)&&access==='account'))return '模型与原有额度来源不兼容。';
  return '';
}

function refusal(data){
  const issues=Array.isArray(data?.problems)?data.problems:[];
  if(data?.ok===true && !issues.length)return '';
  if(data?.reason==='conflict')return '保存时原配置已变，请刷新后重试。';
  if(data?.reason==='forbidden')return 'Mira 拒绝保存，请检查管理员权限。';
  const code=issues.map(p=>[p.field,p.code].filter(Boolean).join(' ')).join('、');
  return 'Mira 拒绝保存'+(code?'（'+code.slice(0,120)+'）':'。');
}

export function settingsService(open=connect){
  // token 只用于定位本机读取版本。完整助手信息不会发送到 UI。
  const plans=new Map();
  const prune=()=>{
    const now=Date.now();
    for(const [key,v] of plans)if(now-v.at>600000)plans.delete(key);
    while(plans.size>64)plans.delete(plans.keys().next().value);
  };
  async function read(){
    const host=await open();
    const {view,roster}=await load(host);
    const originals=new Map(roster.assistants.map(a=>[uid(a),{id:a.id,name:a.name,createdAt:a.createdAt,credit:a.credit,avatar:a.avatar,...pick(a)}]));
    plans.set(view.token,{hostPort:host.hostPort,at:Date.now(),originals,canEdit:view.canEdit});
    prune();
    return view;
  }
  async function avatar({token,id,offset}){
    prune();
    const record=plans.get(token)?.originals.get(id);
    check(record?.avatar,'请刷新助手列表后重试。');
    return avatarPart(record.avatar,offset);
  }
  async function apply(request){
    validatePatch(request);
    prune();
    const plan=plans.get(request.token);
    check(plan?.canEdit,'当前预览已过期或无权编辑，请刷新后重试。');
    check(request.ids.every(id=>plan.originals.has(id)),'选择中有不在原始名单里的助手。');
    plans.delete(request.token);
    const host=await open();
    check(plan.hostPort===host.hostPort,'Mira 实例已改变，请刷新。');
    const live=await load(host);
    check(live.view.canEdit,'只有本空间所有者或管理员可以保存助手设置。');
    const current=new Map(live.roster.assistants.map(a=>[uid(a),a]));
    const results=[];
    for (const id of request.ids){
      const prior=plan.originals.get(id),a=current.get(id);
      const item={id,status:'skipped',reason:''};
      results.push(item);
      if (!a || prior.id!==a.id || prior.createdAt!==a.createdAt || prior.name!==a.name){
        item.reason='助手记录已更换或移除，已跳过。';continue;
      }
      if(!eq(prior,a)||a.credit!==prior.credit){
        item.reason='配置已被修改，保留他人的变更。';continue;
      }
      const goal={...pick(a),...request.patch};
      if(eq(a,goal)){item.status='unchanged';continue}
      item.reason=compatible(goal,a.credit,live);
      if(item.reason)continue;
      try{
        const saved=await host.save(a,request.patch);
        item.reason=refusal(saved);
        item.status=item.reason?'failed':'pending';
      }catch(e){
        item.status='failed';
        item.reason=e.message||'未确认保存结果。';
      }
    }
    if(results.some(i=>i.status==='pending')){
      let fresh;
      try{fresh=new Map((await host.roster()).assistants.map(a=>[uid(a),a]))}catch{fresh=new Map()}
      for (const item of results){
        if(item.status!=='pending')continue;
        const after=fresh.get(item.id),before=current.get(item.id);
        if(after && after.id===before.id && eq(after,{...pick(before),...request.patch}) && after.credit===before.credit){
          item.status='updated';
        }else{
          item.status='failed';item.reason='Mira 未能回读到预期值，请刷新核对。';
        }
      }
    }
    return {ok:true,results};
  }
  return {read,apply,avatar};
}

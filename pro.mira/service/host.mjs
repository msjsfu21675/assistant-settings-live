import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {readdir,open} from 'node:fs/promises';
import {constants} from 'node:fs';

const run=promisify(execFile);
const home=process.env.MIRASIM_HOME || join(homedir(),'.mirasim');
const launcher=join(home,'bin',process.platform==='win32'?'mirasim.exe':'mirasim');

// 只接受 chatAssistants 返回的当前头像摘要。调用方不提供路径或摘要。
export async function avatarPart(digest,offset=0){
  const size=216000;
  if(!/^[0-9a-f]{64}$/.test(digest)||!Number.isSafeInteger(offset)||offset<0||offset%size!==0)
    throw new Error('无效的头像记录。');
  const file=join(home,'chat','blobs','sha256',digest.slice(0,2),digest.slice(2));
  let fd;
  try {
    fd=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
    const meta=await fd.stat();
    if(!meta.isFile()||meta.size>5*1024*1024||offset>=meta.size)throw new Error();
    const magic=Buffer.alloc(12);
    await fd.read(magic,0,12,0);
    const start=magic.toString('hex');
    const type=start.startsWith('89504e470d0a1a0a')?'png':start.startsWith('ffd8ff')?'jpeg':
      /^(474946383961|474946383761)/.test(start)?'gif':/^52494646.{8}57454250/.test(start)?'webp':'';
    if(!type)throw new Error();
    const buf=Buffer.alloc(Math.min(size,meta.size-offset));
    const part=await fd.read(buf,0,buf.length,offset);
    if(part.bytesRead!==buf.length)throw new Error();
    const end=offset+part.bytesRead;
    return {ok:true,type,part:buf.toString('base64'),next:end<meta.size?end:0};
  }catch{throw new Error('当前助手头像暂不可用。')}
  finally{await fd?.close()}
}

// 仅连接本插件所属的 Mira。多实例且没有宿主端口时拒绝猜测。
// 端口发现只列目录，身份验证交给本机安装的官方 CLI。
async function port(){
  if (/^[1-9]\d{0,4}$/.test(process.env.MIRASIM_HOST_PORT || '')) return process.env.MIRASIM_HOST_PORT;
  const names=await readdir(join(home,'run'));
  const ports=names.flatMap(n=>/^local-(\d+)\.token$/.exec(n)?.slice(1) || []);
  if(ports.length!==1) throw new Error('无法确定当前 Mira 实例，请检查运行中的 Mira。');
  return ports[0];
}

export async function connect(){
  const hostPort=await port();
  async function cli(args){
    let output;
    try {
      output=await run(launcher,['ui-cli','--port',hostPort,...args],{
        shell:false,windowsHide:true,timeout:18000,maxBuffer:16*1024*1024,encoding:'utf8'
      });
    } catch (e){
      // execFile 的异常可能包含保存命令的完整参数，不向页面回传。
      if(e.code==='ENOENT')throw new Error('找不到本机 Mira CLI，请更新并重新启动 Mira。');
      if(e.killed)throw new Error('Mira 响应超时，请刷新后核对。');
      if(/forbidden|not.allowed|permission denied/i.test(e.stderr||''))throw new Error('Mira 拒绝了当前身份的操作。');
      throw new Error('本机 Mira 未正常响应，请刷新后重试。');
    }
    try{return JSON.parse(output.stdout)}catch{throw new Error('无法解析本机 Mira 返回的结果。')}
  }
  async function atom(name,args,type){
    const json=JSON.stringify(args);
    if(json.length>26000 || Buffer.byteLength(json)>100000)throw new Error('该助手的配置较长，请从助手设置页修改。');
    const result=await cli(['call',name,'--args',json,'--timeout','15000']);
    const frame=result.frames?.find(f=>f.type===type);
    if(!frame || result.ok===false)throw new Error('Mira 未返回有效的'+(type==='catalog'?'模型目录':'助手配置')+'。');
    return frame;
  }
  return {
    hostPort,
    async roster(){
      const data=await atom('chatAssistants',{},'chatAssistantList');
      if(data.ok===false||!Array.isArray(data.assistants))throw new Error('没有读取助手的权限。');
      return data;
    },
    async agents(){
      const dir=await cli(['chat','assistants','options']);
      if(!Array.isArray(dir.agents))throw new Error('无法读取已安装的 Agent。');
      return dir.agents.filter(a=>a.installed && a.canBeAssistant);
    },
    async menu(agent){
      const frame=await cli(['catalog','--agent',agent]);
      if (frame.agent!==agent||!Array.isArray(frame.models))throw new Error('返回的模型目录与 Agent 不匹配。');
      return frame;
    },
    async save(original,patch){
      const {uid,runnable,agentLabel,unsupported,health,...before}=original;
      return atom('chatAssistantsSave',{upsert:{...before,...patch},ifMatch:before},'chatAssistantsSaved');
    }
  };
}

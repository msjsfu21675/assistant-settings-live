import {createInterface} from 'node:readline';
import {settingsService} from './settings.mjs';

const service=settingsService();
const tools=[
  {name:'read_settings',description:'读取本机助手、可用 Agent、模型分组及思考强度。',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'read_avatar',description:'获取当前助手名册里指定助手的头像分片。',inputSchema:{type:'object',properties:{
    token:{type:'string'},id:{type:'string'},offset:{type:'integer',minimum:0}},required:['token','id'],additionalProperties:false}},
  {name:'apply_settings',description:'仅保存所选助手的默认 Agent、模型或思考强度，逐项核验。',inputSchema:{
    type:'object',required:['token','ids','patch'],additionalProperties:false,
    properties:{
      token:{type:'string'},ids:{type:'array',minItems:1,maxItems:30,items:{type:'string'},uniqueItems:true},
      patch:{type:'object',additionalProperties:false,minProperties:1,properties:{agent:{type:'string'},model:{type:'string'},effort:{type:'string'}}}
    }
  }}
];
let managed=false;
function response(id,result){
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,result})+'\n');
}
function error(id,code,message){
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,error:{code,message}})+'\n');
}
const channel=createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of channel){
  if(!line.trim())continue;
  let req;
  try{req=JSON.parse(line)}catch{error(null,-32700,'Invalid JSON');continue}
  if(!req||req.id==null)continue;
  const {id,method,params}=req;
  if(method==='initialize'){
    managed=params?.clientInfo?.name==='mira-plugin-service';
    response(id,{serverInfo:{name:'assistant-settings-service',version:'1.0.1'},
      protocolVersion:params?.protocolVersion||'2024-11-05',capabilities:{tools:{}}});
    continue;
  }
  if(method==='ping'){response(id,{});continue}
  if(method==='tools/list'){response(id,{tools:managed?tools:[]});continue}
  if(method!=='tools/call'){error(id,-32601,'Unknown method');continue}
  let payload;
  try{
    if(!managed)throw new Error('此服务只接受由 Mira 托管的插件界面调用。');
    if(params?.name==='read_settings')payload=await service.read();
    else if(params?.name==='read_avatar')payload=await service.avatar(params.arguments||{});
    else if(params?.name==='apply_settings')payload=await service.apply(params.arguments||{});
    else throw new Error('未知操作。');
  }catch(e){
    payload={ok:false,message:e.message||'无法访问本机助手设置。'};
  }
  response(id,{content:[{type:'text',text:JSON.stringify(payload)}],structuredContent:payload.part?undefined:payload,isError:!payload.ok});
}

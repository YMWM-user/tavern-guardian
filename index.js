import {mountGuard,GUARD_VERSION} from './guard.mjs';
const KEY='mvu_guard_native_prototype_v1';
const LEGACY_ID='537f8eb7-42d7-4bfb-82ea-2472e7230d73';
const ROOT_ID='mvu-guard-host';
const SETTING_ID='mvu-guard-native-settings';
const ENTRY_ID='mvu-guard-native-entry';
const ctx=()=>globalThis.SillyTavern?.getContext?.();
let active=false, owner=null, settingsNode=null, menuNode=null, instance=null;
const getSettings=()=>{
  const c=ctx(),all=c?.extensionSettings;
  if(!all||typeof all!=='object')return {paused:false};
  const prior=all[KEY];
  return prior&&typeof prior==='object'&&typeof prior.paused==='boolean'?{paused:prior.paused}:{paused:false};
};
function saveSetting(key,v){
 const c=ctx();if(!c?.extensionSettings)return;
 const s=getSettings();s[key]=!!v;c.extensionSettings[KEY]=s;
 c.saveSettingsDebounced?.();
}
function configuredLegacy(){
  const th=globalThis.TavernHelper;
  if(!th)return {conflict:false};
  try{
    if(typeof th.getScriptTrees!=='function')return {unknown:true};
    const data=th.getScriptTrees({type:'global'});
    if(!Array.isArray(data))return {unknown:true};
    const visit=(rows,enabled=true,depth=0)=>{
      if(depth>20||!Array.isArray(rows))return false;
      for(const row of rows){
        if(!row||typeof row!=='object')continue;
        const on=enabled&&row.enabled!==false;
        if(on&&row.id===LEGACY_ID)return true;
        if(on&&Array.isArray(row.scripts)&&visit(row.scripts,on,depth+1))return true;
      }
      return false;
    };
    return {conflict:visit(data)};
  }catch{return {unknown:true};}
}
function conflictReason(){
  const existing=document.getElementById(ROOT_ID);
  if(existing&&existing!==owner)return '检测到已有酒馆守护实例，请先停用旧版脚本并刷新；本扩展不接管它。';
  if(owner?.shadowRoot?.getElementById('version')?.textContent.includes('重复启用'))return '检测到旧脚本重复启用。请停用旧脚本并刷新；本扩展暂停。';
  const old=configuredLegacy();
  if(old.conflict)return '检测到同ID旧酒馆守护脚本仍设为启用。请先在酒馆助手中停用它并刷新。';
  if(old.unknown)return '当前无法证明酒馆助手旧脚本未启用；为避免重复，本原型暂停。';
  return '';
}
const text=(n,v)=>{if(n)n.textContent=String(v??'');};
const make=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n;};
function announce(msg){
 text(settingsNode?.querySelector('.mg-native-status'),msg);

}
function settingsUI(){
 const parent=document.getElementById('extensions_settings2')??document.getElementById('extensions_settings');
 if(!parent)return;
 const old=document.getElementById(SETTING_ID);if(old&&old!==settingsNode)return;
 if(!settingsNode){
  const d=make('details');d.id=SETTING_ID;
  const title=make('summary',null,'酒馆守护 · 原生 '+GUARD_VERSION);
  const desc=make('p','mg-native-desc','独立前端扩展，与旧版脚本二选一。不会自动修复、保存或请求模型。');
  const actions=make('div','mg-native-actions');
  const open=make('button','menu_button','打开守护');open.id='mvu-guard-native-open';open.type='button';open.hidden=true;open.addEventListener('click',openPanel);
  const label=make('label','checkbox_label');const check=document.createElement('input');check.type='checkbox';check.checked=getSettings().paused;check.addEventListener('change',()=>{
   saveSetting('paused',check.checked);
   if(check.checked){stop();announce('已暂停。');}else start();
  });
  label.append(check,document.createTextNode(' 暂停本扩展'));
  actions.append(open,label);
  const cap=make('p','mg-native-desc mg-native-cap','桌面已验证组合可手动修正，需预览后确认。其他宿主仅提供只读能力。');
  const status=make('p','mg-native-status','等待打开。');status.setAttribute('aria-live','polite');
  d.append(title,desc,actions,cap,status);
  settingsNode=d;parent.append(d);
 }
}
function addMenu(){
 const menu=document.getElementById('extensionsMenu');if(!menu||menuNode)return;
 if(document.getElementById(ENTRY_ID))return;
 const btn=make('button','list-group-item flex-container interactable','酒馆守护（原生）');btn.type='button';btn.id=ENTRY_ID;btn.hidden=true;btn.setAttribute('aria-label','打开酒馆守护原生扩展');
 btn.addEventListener('click',openPanel);menu.append(btn);menuNode=btn;
}
function stop(){
  if(menuNode)menuNode.hidden=true;const open=settingsNode?.querySelector('#mvu-guard-native-open');if(open)open.hidden=true;
  const guard=instance;instance=null;
  try{guard?.dispose();}finally{owner=null;}
}
function start(){
  if(!active||getSettings().paused){announce('已暂停。');return false;}
  const why=conflictReason();
  if(why){stop();announce(why);return false;}
  if(instance)return true;
  try{
    instance=mountGuard({menu:menuNode,allowed:()=>active&&!!instance&&!getSettings().paused&&!conflictReason()});
    owner=instance.host;
    const tt=owner?.dataset.mvuGuardTauriReadOnly==='true';
    text(settingsNode?.querySelector('.mg-native-cap'),tt?'TT默认安全核对与草案；完成本机自检及明确试用后才可能手动保存。':'手动修正需预览后确认。仅保留最近一次整批撤销。AI 分析须另行确认。');
    announce(tt?'TT 已就绪 · 默认安全模式':'已就绪 · 修正前请核对目标与数值');
    return true;
  }catch(e){console.error('Guard startup failed',e.name,e.message);announce('启动失败，请检查扩展环境后刷新。');return false;}
}
function openPanel(){if(start()&&owner?.dataset.mvuGuardScope==='mvu')instance.open();}
export function activate(){
  if(active)return;
  active=true;settingsUI();addMenu();start();
}
export function deactivate(){
  active=false;stop();settingsNode?.remove();menuNode?.remove();settingsNode=menuNode=null;
}

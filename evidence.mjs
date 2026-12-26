// This layer can withdraw a suggested value, never invent or replace one.
// Only inspect text already accepted by Scope. Do not scan raw chat or reasoning.
const provisional = /(?:练习|演练|模拟|演示|展示用|示范|预览|暂时显示|临时测量|测试用|试算|草稿|预估值|(?:尚未|还没|并未|没有|并非|未曾|不计入).{0,10}(?:入账|结算|更新|更改|实际|正式|记录|生效))/u;
const leave = /离开|离场|退场|走出|离去|离席|走远/u;
const back = /回来|返回|折返|回到|会合|归队|跟上|追上|重新加入|仍.{0,5}(?:看见|看到|在场)|再度出现/u;
const final = /最终|最后|实际|结算后|清点后|确认后|更正|纠正|改为|应为|剩下/u;
function reason(item,clauses,actors){
  const names=item.path.split('.'), key=names.at(-1), actor=names.at(-2);
  const departure=key.endsWith('在场')&&item.target===false;
  let seen=false,leaving=false,previous='';
  for(const line of clauses){
    const local=line.includes(key)||(actor&&line.includes(actor))||key.endsWith('时间')&&line.includes('时间');
    if(local)seen=true;
    if(departure){
      if((!actor||line.includes(actor))&&leave.test(line))leaving=true;
      const other=actor&&!line.includes(actor)&&actors.some(name=>line.startsWith(name));
      if(leaving&&!other&&back.test(line)&&!/(?:没有|未曾|并未|仍不|尚未)(?:回来|返回|归队|在场)/u.test(line)){
        return '离场后又有返回或同行线索，请核对人物最终位置';
      }
    }
    if(!seen){previous=line;continue;}
    if(previous&&provisional.test(previous)&&/(?:以下|如下|这次|本次|仅供|模式|举例|示例|演示|模拟)/u.test(previous))
      return '前文标为临时或演示状态，请核对正式状态';
    previous='';
    if(provisional.test(line)&&!/(?:另一人|另一个时区|他人|别人的)/u.test(line))
      return '存在临时记录或未生效的说明，请核对正式状态';
    if(typeof item.target==='number'&&final.test(line)&&local){
      const numbers=line.match(/[-+]?\d+(?:\.\d+)?/g);
      if(numbers&&Number(numbers.at(-1))!==item.target)
        return '结算数值与前文不一致，请核对最终值';
    }
  }
}
export function reviewFindings(f){
  if(!f?.scope?.plain||f.scope.skip||!f.issues.length)return f;
  const clauses=f.scope.plain.split(/[。！？；，\n]+/u).filter(Boolean);
  const actors=[...f.map.keys()].filter(p=>p.endsWith('.在场')).map(p=>p.split('.').at(-2)).filter(Boolean);
  const issues=f.issues.map(i=>{
    if(!i.path||i.target===undefined)return i;
    const source=reason(i,clauses,actors);
    return source?{path:i.path,source,withheld:true,code:JSON.stringify([i.path,source])}:i;
  });
  if(!issues.some(i=>i.withheld))return f;
  return {...f,issues:issues.filter(i=>i.path||i.close||f.shape?.kind!=='missing'||issues.some(x=>x.target!==undefined))};
}

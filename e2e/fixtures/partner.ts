import { readFileSync } from "node:fs";
import { LOCALES } from "../../src/shared/constants.ts";
import { storeSteps } from "../../tooling/readme/assets.ts";
// Synthetic page only. No dashboard responses or account data are recorded.
export function partnerFixture(mode: string) {
  const names = LOCALES.map(
    (l) =>
      JSON.parse(
        readFileSync(
          "public/_locales/" + l.replace("-", "_") + "/messages.json",
          "utf8",
        ),
      ).extensionName.message,
  );
  return `<!doctype html><meta charset=utf-8><main></main><script>
 const main=document.querySelector("main"),mode=${JSON.stringify(mode)},names=${JSON.stringify(names)};
 const base=location.pathname.replace("packages/dashboard",""), locales=${JSON.stringify(LOCALES)};
 const files=${JSON.stringify(storeSteps.map((step, i) => i + 1 + "-" + step + ".png"))};
 const label={"zh-CN":"中文(中国)","zh-TW":"中文(台湾)",en:"英语",ko:"朝鲜语",ru:"俄语",ja:"日语"};
 function path(s){history.replaceState(null,"",base+s)}
 function count(key){localStorage[key]=Number(localStorage[key]||0)+1}
 function button(parent,text,fn,aria){
   const b=document.createElement("button"); b.textContent=text;if(aria)b.setAttribute("aria-label",aria);
   b.onclick=fn;parent.append(b);return b;
 }
 function home(){
   path("packages/dashboard");
   main.innerHTML="<h1>Skindex Avatar Drawer</h1><p>"+(mode==="other-account"?"Stranger":"Test studio")+"</p><p>djdcmbceckehpalfiikjhmpmgmaoindb</p><p>更新 - Skindex Avatar Drawer 版本 2.3.4</p><p>"+(mode==="pending"?"正在审阅":"正在草拟")+"</p>";
   button(main,"编辑",pack);button(main,"发布",()=>count("forbidden"));
 }
 function pack(){
   path("packages");main.innerHTML="<h2>已验证当前程序包</h2><table><tr><td>程序包中的语言: 英语, 日语, 朝鲜语, 俄语, 中文(中国), 中文(台湾)</td><td>"+(mode==="foreign-package"?"2.3.3":"2.3.4")+"</td><td>已完成</td></tr></table>";
   button(main,"Store 一览",list);button(main,"扩展概述",home);
 }
 function list(){
  path("listings");main.innerHTML="<h1>Microsoft Store 清单</h1><table><tr><th>语言</th></tr></table>";
  button(main,"扩展概述",home);button(main,"发布",()=>count("forbidden"));
  for(const [i,l] of locales.entries()){
   const r=document.querySelector("table").insertRow();
   r.insertCell().textContent=label[l];r.insertCell().textContent="已完成";
   button(r.insertCell(),"编辑详细信息",()=>detail(i),"编辑 "+label[l]+" 语言详细信息页");
  }
 }
 function detail(i){
  const l=locales[i];
  main.innerHTML='<app-language-details><h2>'+label[l]+'的详细信息</h2><input disabled id="formly_input_title_0"><textarea id="formly_textarea_description_1">Preserve</textarea><screenshots><ul class="sortable"></ul><input type="file" accept=".png" hidden></screenshots></app-language-details>';
  const d=main.firstChild;d.querySelector("input").value=mode==="wrong-language"?"Different":names[i];
  const save=button(d,"保存草稿",()=>{count("saved");localStorage[l]=JSON.stringify(rows);save.disabled=true});save.disabled=true;
  button(d,"关闭",list);
  const ul=d.querySelector("ul");
  const rows=localStorage[l]?JSON.parse(localStorage[l]):files.map((f,j)=>({name:f,id:l+"-old-"+j}));if(mode==="extra")rows.push(rows[0]);
  function render(){
  ul.replaceChildren();
  for(const item of rows){
    const li=document.createElement("li");li.className="imageassetplaceholder";ul.append(li);
    li.innerHTML='<img class="assetImage" alt="屏幕截图 '+item.name+'" src="https://image.example.test/'+item.id+'?token=test">';
    button(li,"",()=>{
      const dialog=document.createElement('div');dialog.setAttribute("role","dialog");
      dialog.innerHTML="<p>删除屏幕截图</p><p>是否确定要继续删除此屏幕截图?</p>";
      button(dialog,"确认",()=>{if(rows.length!==5||item!==rows[0])count("forbidden");rows.shift();dialog.remove();save.disabled=false;count("remove");render()});
      button(dialog,"取消",()=>dialog.remove());main.append(dialog)
    },"删除屏幕截图 "+item.name);
    button(li,mode==="caption"?"My caption":"添加图像描述",()=>count("forbidden"));
  }}
  render();
  const input=d.querySelector('input[type=file]');
  input.onchange=()=>{
    const file=input.files[0];count("add");
    const id=l+"-new-"+localStorage.add;
    rows.push({name:file.name,id});save.disabled=false;render();
  };
 }
 home();</script>`;
}

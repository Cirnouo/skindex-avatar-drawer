import { readFileSync } from "node:fs";
import { LOCALES } from "../../src/shared/constants.ts";
import { description } from "../../tooling/edge-listing.ts";
import { storeSteps } from "../../tooling/readme/assets.ts";
// Synthetic page only. No dashboard responses or account data are recorded.
export function partnerFixture(mode: string) {
  const names = LOCALES.map(
    (l) =>
      JSON.parse(
        readFileSync(
          `public/_locales/${l.replace("-", "_")}/messages.json`,
          "utf8",
        ),
      ).extensionName.message,
  );
  return `<!doctype html><meta charset=utf-8><main></main><script>
 const main=document.querySelector("main"),mode=${JSON.stringify(mode)},names=${JSON.stringify(names)};
 const base=location.pathname.replace("packages/dashboard",""), locales=${JSON.stringify(LOCALES)};
 const files=${JSON.stringify(storeSteps.map((step, i) => `${i + 1}-${step}.png`))};
 const label={"zh-CN":"中文(中国)","zh-TW":"中文(台湾)",en:"英语",ko:"朝鲜语",ru:"俄语",ja:"日语"};
 function path(s){history.replaceState(null,"",base+s)}
 function count(key){localStorage[key]=Number(localStorage[key]||0)+1}
 function hideText(node){
   const span=document.createElement("span");span.hidden=true;
   span.textContent=node.textContent;node.replaceChildren(span);
 }
 function partial(l){return mode==="hidden-dimension"&&l==="zh-TW"&&!localStorage[l]}
 function button(parent,text,fn,aria){
   const b=document.createElement("button"); b.textContent=mode==="padded"?"  "+text+"\\n":text;if(aria)b.setAttribute("aria-label",aria);
   b.onclick=fn;parent.append(b);return b;
 }
 function home(){
   path("packages/dashboard");
   main.innerHTML="<h1>Skindex Avatar Drawer</h1><p>"+(mode==="other-account"?"Stranger":"Test studio")+"</p><p>扩展 ID djdcmbceckehpalfiikjhmpmgmaoindb</p><p>更新 - Skindex Avatar Drawer 版本 2.3.4</p><p>"+(mode==="pending"?"正在审阅":"正在草拟")+"</p>";
   button(main,"编辑",pack);button(main,"发布",()=>count("forbidden"));
   const header=document.createElement("header");
   header.innerHTML='<button><img width="32" height="32" class="pc-shell-me-photo" alt="account"></button>';
   const account=header.querySelector("img");
   account.setAttribute("aria-label",["other-account","misleading-owner"].includes(mode)?"Stranger":"Test studio");
   if(mode==="missing-owner")account.removeAttribute("aria-label");
   main.prepend(header);
   if(mode==="misleading-owner")main.querySelector("h1").title="Test studio";
   if(mode==="delayed"){
     const owner=main.querySelector("p"), version=main.querySelectorAll("p")[2];
     const label=version.textContent;owner.remove();version.textContent="";
     account.removeAttribute("aria-label");
     setTimeout(()=>{version.textContent=label;account.setAttribute("aria-label","Test studio")},450);
   }
   if(mode==="duplicate-edit")button(main," 编辑 ",()=>count("forbidden"));
   if(mode==="misplaced-alert")main.insertAdjacentHTML("beforeend","<div role=alert>已验证当前程序包</div>");
 }
 function pack(){
   path("packages");main.innerHTML="<h2>已验证当前程序包</h2><table><tr><td>程序包中的语言: 英语, 日语, 朝鲜语, 俄语, 中文(中国), 中文(台湾)</td><td>"+(mode==="foreign-package"?"2.3.3":"2.3.4")+"</td><td>已完成</td></tr></table>";
   button(main,"Store 一览",list);button(main,"扩展概述",home);
   if(mode==="validated"||mode==="warning")main.querySelector("h2").setAttribute("role","alert");
   if(mode==="warning")main.insertAdjacentHTML("beforeend","<div role=alert>已验证当前程序包，但需要人工检查</div>");
 }
 function list(){
  path("listings");main.innerHTML="<h1>Microsoft Store 清单</h1><table><tr><th>语言</th></tr></table>";
  button(main,"扩展概述",home);button(main,"发布",()=>count("forbidden"));
  button(main,"添加语言",()=>{
    const a=document.createElement("a");a.href="#";a.textContent=label["zh-TW"];
    a.onclick=e=>{e.preventDefault();count("created");detail(locales.indexOf("zh-TW"))};main.append(a)
  });
  for(const [i,l] of locales.entries()){
   if(mode==="missing"&&l==="zh-TW"&&!localStorage[l])continue;
   const r=document.querySelector("table").insertRow();
   r.insertCell().textContent=label[l];r.insertCell().textContent=partial(l)?"未完成":"已完成";
   if(mode==="hidden-language")hideText(r.cells[0]);
   if(mode==="hidden-status")hideText(r.cells[1]);
   button(r.insertCell(),"编辑详细信息",()=>detail(i),"编辑 "+label[l]+" 语言详细信息页");
  }
 }
 function detail(i){
  const l=locales[i];
  main.innerHTML='<app-language-details><h2>'+label[l]+'的详细信息</h2><input disabled id="formly_input_title_0"><textarea id="formly_textarea_description_1">Preserve</textarea><screenshots><ul class="sortable"></ul><input type="file" accept=".png" hidden></screenshots></app-language-details>';
  const d=main.firstChild;d.querySelector("input").value=mode==="wrong-language"?"Different":names[i];
  const fresh=partial(l)||(mode==="missing"&&l==="zh-TW"&&!localStorage[l]);
  const desc=d.querySelector("textarea");
  desc.minLength=250;desc.maxLength=10000;
  if(partial(l)){
    desc.value=${JSON.stringify(description)};
    desc.oninput=()=>count("edited");
  }else if(fresh)desc.value="";else if(localStorage["desc"+l])desc.value=localStorage["desc"+l];
  const footer=document.createElement("footer");main.append(footer);
  function footerButton(text,fn){
    const btn=document.createElement("v6_he-button");const span=document.createElement("span");span.textContent=text;btn.append(span);btn.onclick=fn;footer.append(btn);return btn;
  }
  const save=footerButton("保存草稿",()=>{
    count("saved");localStorage[l]=JSON.stringify(rows);localStorage["desc"+l]=desc.value;save.disabled=true;
    const ok=document.createElement('div');ok.role='alert';ok.textContent="草稿已成功保存";main.append(ok);
  });save.disabled=true;
  const close=footerButton(mode==="padded"?"  关闭  ":"关闭",list);
  if(mode==="busy-close"||mode==="late-warning"){
    close.setAttribute("aria-disabled","true");
    setTimeout(()=>{
      if(mode==="late-warning")main.insertAdjacentHTML("beforeend","<div role=alert>Unexpected change</div>");
      close.removeAttribute("aria-disabled");
    },350);
  }
  for(const [size,type] of [["300 x 300","icon-128.png"],["440 x 280","tile-440x280.png"]]){
    const div=document.createElement("div");d.append(div);div.textContent=size+" 添加图像";
    if(partial(l))div.innerHTML="<span hidden>"+size+"</span> 添加图像";
    const asset=()=>{const img=document.createElement("img");img.alt=type;img.className="assetImage";img.src="https://image.example.test/"+type;div.append(img)};
    if(!fresh){asset();continue}
    const input=document.createElement('input');input.type='file';input.accept='.png';div.append(input);
    input.onchange=()=>{if(input.files[0].name!==type)count("forbidden");input.remove();count("assets");asset()};
  }
  const ul=d.querySelector("ul");
  const original=mode==='legacy'?[...files,"5-download-dark.png"]:files;
  const rows=localStorage[l]?JSON.parse(localStorage[l]):fresh?[]:original.map((f,j)=>({name:f,id:l+"-old-"+j}));if(mode==="extra")rows.push(rows[0]);
  if(mode==="unexpected")rows.push({name:"5-unrelated.png",id:l+"-extra"});
  if(mode==="reordered")rows.reverse();
  function render(){
  ul.replaceChildren();
  for(const item of rows){
    const li=document.createElement("li");li.className="imageassetplaceholder";ul.append(li);
    li.innerHTML='<img class="assetImage" alt="屏幕截图 '+item.name+'" src="https://image.example.test/'+item.id+'?token=test">';
    button(li,"",()=>{
      const dialog=document.createElement('div');dialog.setAttribute("role","dialog");
      dialog.innerHTML="<p>删除屏幕截图</p><p>是否确定要继续删除此屏幕截图?</p>";
      button(dialog,"确认",()=>{
        const rotation=rows.length===original.length+1&&item.name===rows.at(-1).name;
        const retire=mode==="legacy"&&item.name==="5-download-dark.png"&&rows.length===5&&
          files.every((name,n)=>rows[n+1].name===name&&rows[n+1].id.startsWith(l+"-new-"));
        if(item!==rows[0]||(!rotation&&!retire))count("forbidden");
        rows.shift();dialog.remove();save.disabled=false;count("remove");render()
      });
      button(dialog,"取消",()=>dialog.remove());main.append(dialog)
    },"删除屏幕截图 "+item.name);
    const caption=button(li,mode==="caption"?"My caption":"添加图像描述",()=>count("forbidden"));
    if(mode==="hidden-caption")hideText(caption);
  }}
  setTimeout(render,50);
  const input=d.querySelector('screenshots input[type=file]');
  input.onchange=()=>{
    const file=input.files[0];if(rows.length>=6)count("forbidden");count("add");
    const id=l+"-new-"+localStorage.add;
    rows.push({name:file.name,id});save.disabled=false;render();
  };
 }
 home();</script>`;
}

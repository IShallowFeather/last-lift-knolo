const el=id=>document.getElementById(id);
const model=readCards(texts), plan=planner(model);
let zh=navigator.language.toLowerCase().startsWith("zh");
let minute=6, analysisMode=false, edits=[], scale=1, dx=0, dy=0;
let trial={trail:[],forced:null,short:false};
const tr=(en,cn)=>zh?cn:en;
const edgeName=i=>zh?["門廳","西電梯","畫廊","咖啡廳","東電梯","露臺","連橋"][i]:model.edges[i][0];
const time=m=>"09:"+String(m).padStart(2,"0");
const number=i=>String(i+1).padStart(2,"0");
const label=s=>({"+":tr("Open","開放"),"-":tr("Closed","關閉"),"?":tr("Unknown","待確認")})[s];
const tone=s=>({"+":"green","-":"red","?":"amber"})[s];
const icons={
 map:"M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16",
 chart:"M4 20V11 M12 20V4 M20 20v-6",
 globe:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20",
 arrow:"M4 12h16m-7-7 7 7-7 7", yes:"m4 12 5 5L20 6", no:"M6 6l12 12 M18 6 6 18",
 chevron:"m9 5 7 7-7 7", plus:"M4 12h16M12 4v16", minus:"M4 12h16",
 fit:"M4 9V4h5M15 4h5v5M4 15v5h5m6 0h5v-5",clock:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
 redo:"M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",undo:"m8 4-5 5 5 5M3 9h12c8 0 8 11 0 11H9",
 level:"M2 19h20 M3 16l17-9 M3 10V7l4-2", link:"M6 18 18 6 M7 6h11v11",
 file:"M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6"
};
const icon=id=>'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
const html=(id,value)=>el(id).innerHTML=value;
function current(){
  const obs=snapshot(model,minute);
  const overrides=Object.fromEntries(edits);
  for(const i of Object.keys(overrides))if(overrides[i]===undefined)delete overrides[i];
  const states=obs.map((o,i)=>overrides[i]??o.value).join("");
  return {model,plan,zh,minute,proof,obs,overrides,states,trial,result:plan(states)};
}
function showAnalysis(enable,scroll=false) {
  analysisMode=enable;render();
  if(scroll)window.scrollTo(0,0);
}
function update(i,v){
  if(current().states[i]!==v)edits.push([i,v]);
  render();
  el("decision").focus({preventScroll:true});
}
function selectTime(m){minute=m;edits=[];render()}
function answer({result:r,overrides}) {
  const motif=Array.from({length:13},(_,n)=>'<path d="M'+(82+9*n)+' 10 5 '+(87+9*n)+' V'+(99+9*n)+' L'+(94+9*n)+' 10"/>').join("");
  let title,copy,actions="",status,why;
  if(r.kind==="check"){
    status=tr("CHECK REQUIRED","等待查證");
    title=tr("Check "+edgeName(r.ask)+" first","先確認"+edgeName(r.ask));
    if(minute===6 && !Object.keys(overrides).length){
      copy=tr("The west route is quicker, but two links need checking. One call east could confirm an 8-minute route.",
        "西側雖快，卻有兩處待確認。只要東電梯正常運作，就能走東側的 8 分鐘路線。");
    } else {
      const {open,closed}=r.choices[0];
      copy=tr("If open, up to "+open+" more checks. If closed, up to "+closed+" more. Select the staff reply below.",
        "請選擇現場回報。若開放，"+(open?"最多還需查證 "+open+" 處":"就能確定通路")+"。若關閉，"+(closed?"最多還需查證 "+closed+" 處":"就能確定結果")+"。");
    }
    actions='<button id="open">'+icon("yes")+tr("Open",model.edges[r.ask][4]==="lift"?"正常運作":"開放")+'</button>'+
      '<button id="close">'+icon("no")+tr("Closed",model.edges[r.ask][4]==="lift"?"停駛":"關閉")+'</button>';
    why=tr("Compare the options","為什麼先問這裡？");
  }else if(r.kind==="confirmed"){
    status=tr("ROUTE CONFIRMED","通路已確認");
    title=tr(r.route.time+" min to the show",r.route.time+" 分鐘到版畫展");
    copy=r.route.path.map(edgeName).join(" → ");
    why=tr("Inspect this route","檢視路線依據");
  }else{
    status=tr("NO STEP-FREE ROUTE","動線中斷");
    title=tr("No way through","暫時無法通行");
    const closed=r.cut.map(edgeName).join(zh?"、":", ");
    copy=tr("These closures block every route, even if all unknown links open. "+closed+".",
      closed+"關閉。即使待確認的設施全部開放，也沒有無階梯路線能抵達展場。");
    why=tr("Inspect the obstruction","查看阻斷位置");
  }
  el("verdict").className=r.kind;
  html("verdict",'<svg viewBox="0 0 180 180" class="motif" aria-hidden="true" fill="none" stroke="white" stroke-width="1.1">'+motif+'</svg>'+
    '<div class="overline"><em></em>'+status+'<b>'+time(minute)+'</b></div>'+
    '<h2 tabindex="-1" id="decision">'+title+'</h2><p>'+copy+'</p><div id="actions">'+actions+'</div>'+
    '<button id="why">'+why+icon("arrow")+'</button>');
  if(actions){el("open").onclick=()=>update(r.ask,"+");el("close").onclick=()=>update(r.ask,"-")}
  el("why").onclick=()=>showAnalysis(true,true);
}
function render(){
  const ctx=current(),{states,obs,overrides,result}=ctx;
  document.documentElement.lang=zh?"zh-Hant":"en";
  html("desk",icon("map")+tr("Route desk","展館動線"));
  html("lab",icon("chart")+tr("Decision lab","決策分析"));
  html("lang",icon("globe")+tr("繁體中文","English"));
  html("intro","?");
  el("intro").setAttribute("aria-label",tr("How to use","使用說明"));
  el("desk").setAttribute("aria-pressed",!analysisMode);
  el("lab").setAttribute("aria-pressed",analysisMode);
  el("scene").hidden=analysisMode;el("analysis").hidden=!analysisMode;
  html("fiction",tr("Fictional gallery · Reports expire after 6 minutes · Snapshot only","虛構展館模擬　／　通報滿 6 分鐘失效　／　僅反映當下狀態"));
  html("evidence",analysisMode?icon("map")+tr("Back to the map","回到展館"):icon("file")+tr("Knolo · Two receipts","Knolo · 兩份查詢收據")+icon("link"));
  if(analysisMode){
    html("analysis",renderLab(ctx));bindLab(el("analysis"),ctx);return;
  }
  trial={trail:[],forced:null,short:false};
  html("destination",tr("Gate","入口")+icon("arrow")+tr("Print show","版畫展"));
  html("step",icon("level")+tr("Step-free","無階梯動線"));
  html("keys",["#077b60","#d04427","#976000","#334fe0"].map((color,i)=>
    '<span><i style="--dot:'+color+'"></i>'+[label("+"),label("-"),label("?"),tr("Ask first","優先查證")][i]+'</span>').slice(0,result.kind==="check"?4:3).join(""));
  el("keys").classList.toggle("resolved",result.kind!=="check");
  for(const [id,name] of [["minus",tr("Zoom out","縮小")],["fit",tr("Reset view","復原視角")],["plus",tr("Zoom in","放大")],["dismiss",tr("Close","關閉視窗")]]){
    html(id,icon(id==="dismiss"?"no":id));el(id).title=name;el(id).setAttribute("aria-label",name);
  }
  html("art",venueSVG({...ctx,focus:-1}));
  moveMap();
  document.querySelector(".time-label").innerHTML=icon("clock")+tr("Time","時間軸");
  const captions=zh?["開館","回報衝突","電梯停駛","連橋開放"]:["Opening","Conflict","Outage","Detour"];
  html("times",model.minutes.map((m,i)=>'<button id="t'+m+'" aria-pressed="'+(minute===m)+'"><b>'+time(m)+'</b><small>'+captions[i]+'</small></button>').join(""));
  for(const m of model.minutes)el("t"+m).onclick=()=>{selectTime(m);el("t"+m).focus({preventScroll:true})};
  answer(ctx);
  html("ledger-title",tr("Facilities","設施狀態"));
  html("reset",icon("redo")+tr("Reset","重設"));
  html("undo",icon("undo")+tr("Undo","復原"));
  el("undo").hidden=!edits.length;el("reset").disabled=!edits.length;
  html("links",obs.map((o,i)=>{
    const note=i in overrides?tr("Simulated","模擬"):o.reason==="expired"?tr("Expired","已過期"):o.reason==="conflict"?tr("Conflict","有衝突"):o.at==null?tr("No report","無通報"):time(o.at);
    return '<button class="linkrow '+(i===result.ask?"next":"")+'" id="row'+i+'"><span class="num">'+number(i)+'</span><span>'+edgeName(i)+'</span>'+
      '<span class="recency">'+note+'</span><span class="tag '+tone(states[i])+'">'+label(states[i])+'</span>'+icon("chevron")+'</button>';
  }).join(""));
  obs.forEach((_,i)=>{
    const row=el("row"+i);
    row.onclick=()=>edit(i);
    const target=el("art").querySelector('[data-edge="'+i+'"]');
    if(target){
      row.onmouseenter=()=>target.querySelector(".fv-ring").style.opacity=1;
      row.onmouseleave=()=>target.querySelector(".fv-ring").style.opacity="";
    }
  });
}
function sheet(tag,title,copy,more=""){
  html("sheet-title",tag);
  html("inside","<h2>"+title+"</h2><p>"+copy+"</p>"+more);
  el("sheet").setAttribute("aria-label",title);el("sheet").showModal();
}
function edit(i){
  const {states,obs,overrides}=current(),o=obs[i];
  const info=o.reason==="conflict"?tr("Two reports disagree at "+time(o.at)+".","兩份 "+time(o.at)+" 的回報互相矛盾。"):
    o.reason==="expired"?tr("The "+time(o.at)+" report has expired.","最近一次通報來自 "+time(o.at)+"，已經過期。"):
    o.at==null?tr("No current report.","沒有可用的通報。"):tr("At "+time(o.at)+" staff reported this link as "+label(o.value).toLowerCase()+".",time(o.at)+" 的通報顯示此處"+label(o.value)+"。");
  const cost=model.edges[i][3];
  sheet("FOXGLOVE　/　"+number(i)+"　·　"+time(minute),edgeName(i)+tr(" · "+cost+" min"," · "+cost+" 分鐘"),
    info+tr(" Try a different condition for this snapshot."," 選擇一個模擬狀態，觀察路線如何改變。"),
    '<section>'+["+","-","?"].map(v=>'<button class="'+tone(v)+'" data-value="'+v+'" aria-pressed="'+(states[i]===v)+'">'+label(v)+'</button>').join("")+'</section>'+
    (i in overrides?'<button class="edit">'+tr("Restore original report","還原此處的原始通報")+'</button>':""));
  for(const b of el("inside").querySelectorAll("[data-value]"))b.onclick=()=>{el("sheet").close();update(i,b.dataset.value)};
  const restore=el("inside").querySelector(".edit");
  if(restore)restore.onclick=()=>{el("sheet").close();edits.push([i,undefined]);render()};
}
const canvas=el("canvas");
function moveMap(){
  const clip=(x,n)=>Math.max(-n,Math.min(n,x));
  dx=clip(dx,(scale-1)*canvas.clientWidth/2);
  dy=clip(dy,(scale-1)*canvas.clientHeight/2);
  el("art").style.transform="translate("+dx+"px,"+dy+"px) scale("+scale+")";
  canvas.classList.toggle("panning",scale>1);
  el("minus").disabled=scale<=1;el("plus").disabled=scale>=2.5;
}
let start=null;
canvas.onpointerdown=e=>{
  if(scale===1||e.target.closest("[data-edge]"))return;
  canvas.setPointerCapture(e.pointerId);start=[dx-e.clientX,dy-e.clientY];
  el("art").style.transition="none";
};
canvas.onpointermove=e=>{if(start){dx=e.clientX+start[0];dy=e.clientY+start[1];moveMap()}};
canvas.onlostpointercapture=()=>{start=null;el("art").style.transition=""};
canvas.onclick=e=>{const item=e.target.closest("[data-edge]");if(item)edit(Number(item.dataset.edge))};
canvas.onkeydown=e=>{if((e.key==="Enter"||e.key===" ")&&e.target.closest("[data-edge]")){e.preventDefault();canvas.onclick(e)}};
el("minus").onclick=()=>{scale=Math.max(1,scale-.5);moveMap()};
el("plus").onclick=()=>{scale=Math.min(2.5,scale+.5);moveMap()};
el("fit").onclick=()=>{scale=1;moveMap()};
el("undo").onclick=()=>{edits.pop();render()};
el("reset").onclick=()=>selectTime(minute);
el("dismiss").onclick=()=>el("sheet").close();
el("intro").onclick=()=>sheet("LAST LIFT　/　01",tr("One call at a time","一次確認一處"),
  tr("A visitor needs to reach the print show without stairs. Pick a time, then answer the proposed call or select any numbered link on the model. A report expires at six minutes. If two equally recent observations conflict the status remains unknown. Changing time clears simulated reports.<br><br>Try 09:06 twice. Choose Open, reset and choose Closed. The decision lab compares all possible answers and shows what two real Knolo receipts can establish.",
  "訪客要避開樓梯，從一樓入口前往二樓版畫展。選擇通報時間，模擬現場人員的回答，或直接點選展館編號。通報滿六分鐘、或同一時間收到相反回報時，需要重新確認。切換時間會清除模擬。<br><br>試試 09:06，先選正常運作，重設後再選停駛。「決策分析」可比較不同查證順序，也能對照兩份 Knolo 收據。"));
el("lang").onclick=()=>{zh=!zh;render()};
el("desk").onclick=()=>showAnalysis(false,true);
el("lab").onclick=()=>showAnalysis(true,true);
el("evidence").onclick=()=>{if(analysisMode)showAnalysis(false,true);else{showAnalysis(true);window.scrollTo(0,document.body.scrollHeight)}};
render();

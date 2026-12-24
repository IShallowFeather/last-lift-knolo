// Count calls in each compatible completion. A forced first choice is followed
// by the normal planner. These counts say nothing about real-world likelihoods.
export function llTally(plan, states, first) {
  const bins = Array(states.length+1).fill(0);
  function explore(s, i, n) {
    if (i == null) {
      bins[n] += 2 ** (s.split("?").length-1);
      return;
    }
    for (const sign of ["+","-"]) {
      const after = s.slice(0,i)+sign+s.slice(i+1);
      explore(after,plan(after).ask,n+1);
    }
  }
  explore(states,first,0);
  return {bins, total:bins.reduce((a,count,n)=>a+count*n,0)};
}

function llDecision({zh,model,plan,states,minute}, trail, forced) {
  const t=(a,b)=>zh?b:a;
  const name=i=>t(model.edges[i][0],["門廳","西電梯","畫廊","咖啡廳","東電梯","露臺","連橋"][i]);
  const list=arr=>arr.map(name).join(zh?"、":", ");
  const set=(s,i,v)=>s.slice(0,i)+v+s.slice(i+1);
  const s=trail.reduce((s,[i,v])=>set(s,i,v),states);
  const r=plan(s), worlds=2**(s.split("?").length-1), call=forced??r.ask;
  const minutes=n=>t(n+" min",n+" 分鐘");
  const answer=v=>v==="+"?t("Open","開放"):t("Closed","關閉");
  const details=a=>a.kind==="confirmed"?a.route.path.map(name).join(" → "):
    a.kind==="blocked"?t("Closed links · ","阻斷處 · ")+list(a.cut):
    t("At most "+a.calls+" more "+(a.calls===1?"call":"calls"),"還需查證至多 "+a.calls+" 次");
  const title=a=>a.kind==="confirmed"?t("Route found","可通行")+" · "+minutes(a.route.time):
    a.kind==="blocked"?t("No step-free route","無階梯路線全數阻斷"):
    t("Check "+name(a.ask),"查證"+name(a.ask));
  const line=trail.map(([i,v])=>name(i)+" "+answer(v)).join(" → ");
  const head=`<div class="ll-line">
    <span class="ll-tag">09:${String(minute).padStart(2,"0")} &nbsp; / &nbsp; ${t("Decision analysis","決策分析")}</span>
    ${trail.length?`<div class="ll-line"><button data-ll="back">← ${t("Back","上一步")}</button><button data-ll="reset">↺ ${t("Restart","重新推演")}</button></div>`:""}
    </div>${line?`<p>${line}</p>`:""}`;
  if (r.kind!=="check") {
    const go=r.kind==="confirmed";
    const edges=go?r.route.path:r.cut;
    return head+`<div class="ll-shell" aria-live="polite">
    <div class="ll-half"><h2>${title(r)}</h2>
      <p>${go?t("Every link on this route is confirmed open. It is the fastest confirmed path at this moment.","整條路都已確認開放。這是此刻已知可走的最快路線。"):
        t("Even if every unknown link opened, the closed links shown here would still separate the gate from the exhibition.","即使所有未知通道都開放，右列關閉處依然切斷了入口到版畫展的所有路線。")}</p>
      <strong>${t("No more calls needed","不用再打電話查證")}</strong>
      ${trail.length?"":`<p>${t("To compare first calls, try 09:06.","把通報時間切換到 09:06，即可比較第一通該打給誰。")}</p>`}
    </div>
    <div class="ll-half ll-paper"><span class="ll-tag">${go?t("Confirmed links","已確認的通道"):t("Closed barrier","被阻斷的通道")}</span>
      ${edges.map((i,j)=>`<div class="ll-step"><b>${String(j+1).padStart(2,"0")} &nbsp; ${name(i)}</b>
        <span class="${go?"ll-good":"ll-bad"}">${go?minutes(model.edges[i][3]):"× "+answer("-")}</span></div>`).join("")}
    </div></div>`;
  }
  const data=r.choices.map(choice=>({...choice,...llTally(plan,s,choice.i)}));
  const first=data[0], selected=data.find(a=>a.i===call);
  const tied=data.every(a=>a.cost===first.cost);
  const n=r.choices.length;
  const intro=n===1?t("One answer settles it.","再確認一處，就能下結論。"):t("Why call "+name(first.i)+" first?","為什麼先問"+name(first.i)+"？");
  const rule=n===1?t("Only one unknown link remains.","只剩一條通道待查證。"):
    tied?t("All options tie at "+first.cost+" calls in the worst case. Compare the easier branch next, then use map order for any remaining tie.","先問哪一處，最壞情況都要查 "+first.cost+" 次。再比另一種回覆下需要的次數，仍相同就按地圖順序選擇。"):
    t("Choose the smallest worst-case call count. If tied, compare the easier branch, then map order.","先選最壞情況下查證次數最少的一處。同分時再比較較輕鬆的分支，最後按地圖順序決定。");
  const branch=v=>{
    const child=plan(set(s,call,v));
    return `<button class="ll-branch" data-ll="${v}" data-index="${call}">
      <span class="${v==="+"?"ll-good":"ll-bad"}">${v==="+"?"✓":"×"} ${answer(v)}</span>
      <b>${title(child)}</b><small>${details(child)}</small>
      <span class="ll-arrow">${t("Try answer","模擬此回覆")} →</span></button>`;
  };

  return head+`<div class="ll-shell">
  <div class="ll-half">
    <h2>${intro}</h2><p>${rule}</p>
    <div class="ll-table">
      <div class="ll-row"><span>${t("First check","先查哪一處")}</span><span>${t("Max","最多")}</span>
        <span>${t("1 call","一次定案")}</span><span>${t("Total","總次數")}</span></div>
      ${data.map(a=>`<button class="ll-row" data-ll="pick" data-index="${a.i}" aria-pressed="${call===a.i}">
        <b>${name(a.i)}</b><span>${a.cost}</span><span>${a.bins[1]}/${worlds}</span><span>${a.total}</span>
      </button>`).join("")}
    </div>
    <p>${t("Each of the "+worlds+" possible configurations counts once. Totals sum calls across those configurations, following the planner after the first choice. No probabilities assumed.",
      "共 "+worlds+" 種可能組合，每種各算一次。「一次定案」顯示只問一通就有答案的組合數。「總次數」加總各組合的查證次數，第一通後按建議繼續推演。這裡無須假設實際發生機率。")}</p>
  </div>
  <div class="ll-half ll-paper">
    <div class="ll-tree" aria-live="polite">
      <div class="ll-root"><span class="ll-tag">${t("Trial call","模擬通話")} ${trail.length+1}</span>
        <h3>${name(call)}</h3></div>
      <div class="ll-link"></div><div class="ll-split"></div>
      <div class="ll-pair">${branch("+")}${branch("-")}</div>
    </div>
    <div class="ll-chart">
      ${selected.bins.map((count,k)=>count?`<div class="ll-bar">
        <span>${t(k+(k===1?" call":" calls"),k+" 次定案")}</span>
        <div><i style="width:${count*100/worlds}%"></i></div><b>${count}/${worlds}</b>
      </div>`:"").join("")}
    </div>
    <small>${t("Choose a reply to follow a branch. Trial answers leave the venue map unchanged.","點選回覆可沿分支繼續推演。這裡的模擬不會更改展館地圖。")}</small>
  </div></div>`;
}

function llEvidence({zh,proof,model,plan},short) {
  const t=(a,b)=>zh?b:a;
  const active=proof[short?"short":"complete"];
  const {verify,cite}=active;
  const ok=verify.ok && verify.decision==="allow" &&
    verify.stateRoot===cite.pack.stateRoot && verify.byteSha256===cite.pack.byteSha256;
  const marks=[
    "M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17",
    "M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h4",
    short?"M4 12h16":"M3 6l2 2 3-4 M11 6h10 M3 13l2 2 3-4 M11 13h10 M11 20h10"
  ];
  const labels=[t("Map","平面圖"),t("Log","通報"),t("Rules","規則")];
  const sensitivity=short && ok ? [model.expires,model.expires+1].map(expires=>{
    const s=snapshot({...model,expires},6).map(x=>x.value).join("");
    const a=plan(s);
    const name=a.kind==="check"?edgeName(a.ask):a.kind==="blocked"?t("Blocked","中斷"):t("Confirmed","通行");
    const label=expires===model.expires?t("Recorded","原始規則"):t("Hypothetical","假設情境");
    return `<li><span>${label} · ${expires}${t(" min"," 分鐘")}</span><strong>${name}</strong></li>`;
  }).join(""):"";
  const fields=[["receiptId",verify.receiptId],["integrity",verify.integrity],["decision",verify.decision],
    ["byteSha256",verify.byteSha256],["stateRoot",verify.stateRoot],["bundleSha256",cite.bundleSha256]];
  return `<div class="ll-line">
    <div><span class="ll-tag">Knolo · Foxglove</span><h3>${t("Can we trust both searches?","兩份搜尋收據都能拿來指路嗎？")}</h3></div>
    <div class="ll-switch">${[3,2].map(n=>`<button data-ll="limit" data-index="${n}" aria-pressed="${short===(n===2)}">${t("Limit "+n,"取 "+n+" 筆")}</button>`).join("")}</div>
  </div>
  <div class="ll-evidence" aria-live="polite">
    <div class="ll-cards">${marks.map((path,i)=>`<button data-ll="source" data-index="${i}" class="ll-card ${active.ids[i]?"":"ll-empty"}" ${active.ids[i]?"":"disabled"}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>
      <b>${labels[i]}</b>
      <span>${active.ids[i]?t("Read →","讀原文 →"):t("Missing","未取回")}</span></button>`).join("")}</div>
    <div class="ll-explain">
      <b class="${ok?"ll-good":"ll-bad"}">${ok?t("✓ Receipt verified","✓ 收據已驗證"):t("Verification unavailable","未能驗證")}</b>
      <p>${!ok?t("Withhold the answer.","暫不提供路線。"):short?
        t("Withhold the route. The map already excludes stairs, but the search omitted expiry and conflict rules. The simulation above uses all three cards.","暫不指路。平面圖已排除樓梯，但搜尋漏掉了通報時效和衝突處理規則。上方模擬使用完整三張卡。"):
        t("The planner can evaluate the log. The rules exclude stairs and expire reports after six minutes. Switch to two results to see how a verified search can lose that context.","資料足以開始推演。規則指定排除樓梯，通報滿六分鐘失效。切到兩筆，就能看見哪份關鍵資料落在搜尋結果之外。")}</p>
      ${sensitivity?`<div class="ll-expiry"><b>${t("First call at 09:06 · original log","09:06 第一通問誰？使用原始通報")}</b>
        <ul>${sensitivity}</ul><small>${t("Only the lifetime changes. Seven minutes is an illustration outside the pack.","只改變通報有效期。七分鐘為額外推演，未收錄在資料包中。")}</small></div>`:""}
    </div>
  </div>
  <details><summary>${t("Saved CLI verification and citation details","檢視已儲存的 CLI 驗證與引用紀錄")}</summary>
    <dl>${fields.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    <small>${t("Static results. Run npm run replay to repeat both searches locally.","這是已儲存的結果。執行 npm run replay 可在本機重跑兩次搜尋。")}</small>
  </details>`;
}

function bindLab(container,ctx) {
  const lab=container.matches(".llab")?container:container.querySelector(".llab");
  const {trial}=ctx;
  const {trail}=trial;
  lab.onclick=event=>{
    const btn=event.target.closest("button[data-ll]");
    if (!btn) return;
    const key=btn.dataset.ll, i=Number(btn.dataset.index);
    if (key==="source") {
      const hit=ctx.proof[trial.short?"short":"complete"].ids[i];
      if (!hit) return;
      sheet("FOXGLOVE　/　"+number(i),["map.md","log.md","rules.md"][i],
        tr("Saved source card. Replay checks this text against the object returned by Knolo.","本機的原始資料卡。重播查詢時，會與 Knolo 實際取回的內容逐一比對。"),
        '<code class="object-id"></code><pre class="card-text"></pre>');
      el("inside").querySelector(".object-id").textContent=hit;
      el("inside").querySelector(".card-text").textContent=texts[i];
      el("sheet").scrollTop=0;
      return;
    }
    if (key==="limit") {
      trial.short=i===2;
      lab.querySelector("[data-ll-evidence]").innerHTML=llEvidence(ctx,trial.short);
      lab.querySelector('[data-ll="limit"][aria-pressed="true"]').focus({preventScroll:true});
      return;
    }
    if (key==="pick") trial.forced=i;
    else if (key==="back") trial.forced=trail.pop()[0];
    else if (key==="reset") { trail.length=0; trial.forced=null; }
    else { trail.push([i,key]); trial.forced=null; }
    const area=lab.querySelector("[data-ll-decision]");
    area.innerHTML=llDecision(ctx,trail,trial.forced);
    const next=key==="pick"?area.querySelector('[aria-pressed="true"]'):area.querySelector("h2");
    if (key!=="pick") next.tabIndex=-1;
    next.focus({preventScroll:true});
  };
}

function renderLab(ctx) {
  return `<section class="llab">
    <style>
    .llab{--lb:#334fe0;--ld:#59605e;--ll:#d6d8d1;color:#1d201f;font:400 15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang TC","Microsoft JhengHei",sans-serif;text-align:left;container:llab / inline-size}
    .llab *{box-sizing:border-box;min-width:0}
    .llab :is(p,h2,h3,dl,dd){margin:0}
    .llab :is(p,small){color:var(--ld);font-size:14px;line-height:1.55}
    .llab h2{line-height:1.2;font-weight:650;font-size:clamp(23px,2.55cqw,34px);letter-spacing:-.035em;text-wrap:balance}
    .llab h3{font-size:22px;font-weight:650;line-height:1.24;letter-spacing:-.025em}
    .llab button{appearance:none;color:inherit;cursor:pointer;background:none;padding:0;border:0;box-shadow:none;display:block;font:inherit;letter-spacing:inherit;text-align:left;min-height:0;height:auto;border-radius:0;text-transform:none;white-space:normal}
    .llab :is(button,summary):focus-visible{outline:3px solid var(--lb);outline-offset:2px}
    .llab button:hover{background-color:#e9edff}
    .llab .ll-line,.llab .ll-step{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
    .llab .ll-tag{display:block;font:600 12px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--ld)}
    .llab [data-ll-decision]{display:grid;gap:13px;padding-top:12px}
    .llab .ll-shell{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);border:1px solid var(--ll);border-radius:18px;background:#fff;overflow:hidden}
    .llab .ll-half{padding:clamp(16px,2.5cqw,32px);display:flex;flex-direction:column;justify-content:center;gap:16px}
    .llab .ll-paper{background:#f0f2fb;border-left:1px solid var(--ll)}
    .llab .ll-line>button{font-size:14px;font-weight:600;color:var(--lb)}
    .llab .ll-table{display:grid;gap:3px;font-variant-numeric:tabular-nums}
    .llab .ll-row{display:grid;grid-template-columns:minmax(0,1fr) repeat(3,minmax(44px,16%));align-items:center;gap:4px;padding:11px 8px;border-radius:8px;line-height:1.32;width:100%}
    .llab .ll-row>*:not(:first-child){text-align:center}
    .llab .ll-row:first-child{font-size:12px;color:var(--ld);border-bottom:1px solid var(--ll);border-radius:0;padding-block:0 9px}
    .llab .ll-row[aria-pressed=true]{background:var(--lb);color:#fff}
    .llab .ll-row b{font-weight:600}
    .llab .ll-row b::before{content:"";width:12px;height:12px;border:1px solid currentColor;border-radius:50%;display:inline-block;margin-right:8px;box-sizing:border-box}
    .llab .ll-row[aria-pressed=true] b::before{background:radial-gradient(circle,currentColor 42%,transparent 44%)}
    .llab .ll-step{border-bottom:1px solid #cfd5eb;padding-bottom:10px}
    .llab .ll-good{color:#08735c}
    .llab .ll-bad{color:#b23924}
    .llab .ll-root{display:grid;justify-items:center;gap:4px;text-align:center}
    .llab .ll-root h3{font-size:24px}
    .llab .ll-link{height:18px;border-left:1.5px solid var(--lb);margin:0 auto;width:0}
    .llab .ll-split{height:18px;width:calc(50% + 6px);border:1.5px solid var(--lb);border-bottom:0;border-radius:10px 10px 0 0;margin:auto}
    .llab .ll-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .llab .ll-branch{display:flex;flex-direction:column;align-items:start;gap:7px;padding:16px 14px;border:1px solid #d5daea;border-radius:12px;background:#fff;overflow-wrap:anywhere}
    .llab .ll-branch:hover{border-color:var(--lb);background:white}
    .llab .ll-branch:hover .ll-arrow{transform:translateX(3px)}
    .llab .ll-arrow{align-self:stretch;color:var(--lb);font-size:13px;font-weight:600;margin-top:auto;padding-top:8px}
    .llab .ll-branch b{font-size:17px;line-height:1.3}
    .llab .ll-branch :is(small,span),.llab .ll-half>small{font-size:13px}
    .llab .ll-chart{border-top:1px solid #d6daeb;padding-top:15px;display:grid;gap:7px}
    .llab .ll-bar{display:grid;grid-template-columns:70px 1fr auto;align-items:center;gap:10px;font-size:13px;font-variant-numeric:tabular-nums}
    .llab .ll-bar div{height:8px;background:#dce0ef;border-radius:2px}
    .llab .ll-bar i{display:block;height:100%;background:var(--lb);border-radius:2px}
    .llab .ll-book{border-block:1px solid var(--ll);margin-top:28px;padding:22px 0;display:grid;gap:18px}
    .llab .ll-switch{display:flex;border:1px solid var(--ll);border-radius:10px;overflow:hidden;background:white}
    .llab .ll-switch button{padding:9px 14px;font-size:14px;font-weight:600}
    .llab .ll-switch button[aria-pressed=true]{background:#1d201f;color:white}
    .llab .ll-switch button:focus-visible{outline-offset:-3px}
    .llab .ll-evidence{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:22px;align-items:center}
    .llab .ll-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .llab .ll-card{border:1px solid var(--ll);background:white;border-radius:9px;padding:13px;display:grid;gap:15px;justify-items:start}
    .llab .ll-card svg{width:26px;height:26px;color:var(--lb)}
    .llab .ll-card span{color:var(--lb);font-size:13px;font-weight:600}
    .llab .ll-card:disabled{cursor:default}
    .llab .ll-card:disabled span{color:inherit}
    .llab .ll-card.ll-empty{color:#b23924;border:1px dashed currentColor;background:transparent}
    .llab .ll-empty svg{color:inherit}
    .llab .ll-explain{display:grid;gap:6px}
    .llab .ll-expiry{background:#f0f2fb;padding:14px 16px;border-radius:12px;font-size:14px}
    .llab .ll-expiry ul{padding:0;margin:8px 0;list-style:none}
    .llab .ll-expiry li{border-top:1px solid #d5daea;padding:5px 0;display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px}
    .llab .ll-expiry strong{color:var(--lb)}
    .llab .ll-expiry small{font-size:12px}
    .llab summary{cursor:pointer;font-size:13px;color:var(--ld);width:fit-content}
    .llab dl{padding:10px 0}
    .llab dt{font-size:13px;color:var(--ld);margin-top:6px}
    .llab dd{font:12px/1.4 ui-monospace,monospace;overflow-wrap:anywhere;user-select:all}
    @container llab (max-width:760px){
      .llab .ll-shell,.llab .ll-evidence{grid-template-columns:minmax(0,1fr)}
      .llab .ll-paper{border-left:none;border-top:1px solid var(--ll)}
    }
    @container llab (max-width:420px){
      .llab .ll-row{grid-template-columns:minmax(0,1fr) repeat(3,42px);padding-inline:4px;font-size:14px}
      .llab .ll-row:first-child{font-size:11px}
      .llab .ll-branch{padding:12px 9px}
      .llab .ll-card{padding:10px;font-size:13px}
      .llab .ll-branch b{font-size:15px}
    }
    </style>
    <div data-ll-decision>${llDecision(ctx,ctx.trial.trail,ctx.trial.forced)}</div>
    <div class="ll-book" data-ll-evidence>${llEvidence(ctx,ctx.trial.short)}</div>
  </section>`;
}

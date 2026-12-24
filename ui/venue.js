// Foxglove Hall. Coordinates are measured on the two floor plates.
// Keep the diagram, route markers and their keyboard targets on the same projection.
export function venueSVG({states, result, zh, focus = -1}) {
  const H=168, K=.423, N=438, ink="#1d3337", dark="#1a3032", cream="#fffef5";
  const colors={"+":"#077b60","-":"#d04427","?":"#976000"}, blue="#334fe0";
  const en=["Foyer","West lift","Gallery","Cafe","East lift","Terrace","Bridge"];
  const cn=["門廳","西電梯","畫廊","咖啡廳","東電梯","露臺","連橋"];
  const status=zh?{"+":"開放","-":"關閉","?":"未知"}:{"+":"open","-":"closed","?":"unknown"};
  const words=zh?cn:en;
  const out=[], push=s=>out.push(s), num=x=>+x.toFixed(2);
  const pt=(u,v,z=0)=>[num(500+u-v),num(265+(u+v)*K-z)];
  const coords=ps=>ps.map(p=>p.map(num).join(",")).join(" ");
  const poly=(ps,c,a="")=>push('<polygon points="'+coords(ps)+'" fill="'+c+'" '+a+'/>');
  const shape=(d,c,a="")=>push('<path d="'+d+'" fill="'+c+'" '+a+'/>');
  const line=(ps,c,w=1,a="")=>push('<polyline points="'+coords(ps)+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" '+a+'/>');
  const oval=(x,y,rx,ry,c,a="")=>push('<ellipse cx="'+num(x)+'" cy="'+num(y)+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" '+a+'/>');
  const rect=(x,y,w,h,c,r=0,a="")=>push('<rect x="'+num(x)+'" y="'+num(y)+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" '+a+'/>');
  const label=(x,y,s,size,c=ink,weight=700,a="")=>push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+c+'" text-anchor="middle" '+a+'>'+s+'</text>');
  const start=(a="")=>push("<g "+a+">"), end=()=>push("</g>");
  const fade=n=>'opacity="'+n+'"';
  const grad=n=>'url(#fv-'+n+')';
  const edge=(points,z)=>points.map(([a,b])=>pt(a,b,z));
  const tile=(x,y,w,d,z)=>edge([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],z);
  const stucco=["#fffef7","#f1eee2","#d2d5d8"];
  const metal=["#789297","#394e52","#273e42"];
  const wood=["#ebb776","#bd7c4d","#995b39"];
  const orange=["#ff9b44","#ec4b18","#c93415"];
  function block(u,v,z,w,d,h,p=stucco) {
    const top=tile(u,v,w,d,z+h),low=tile(u,v,w,d,z);
    poly([top[1],top[2],low[2],low[1]],p[1]);
    poly([top[2],top[3],low[3],low[2]],p[2]);
    poly(top,p[0]);
  }
  function depth(u,v,z,w,d,a=9) {
    poly(edge([[u,v],[u+w,v],[u+w+a,v+d+a*.2],[u+a,v+d+a*.2],[u,v+d]],z),"#657082",fade(.22));
  }
  function wallAt(u,v,z,s,fn) {
    const [x,y]=pt(u,v,z);
    start('transform="matrix('+s+' '+K+' 0 1 '+x+' '+y+')"');
    fn();end();
  }
  // Plane of a wall projecting toward either viewer-facing corner.
  function poster(u,v,z,s,w,h,variant) {
    wallAt(u,v,z,s,()=>{
      rect(3,4,w,h,"#777675",0,fade(.24));
      rect(0,0,w,h,ink);
      rect(1.8,1.8,w-3.6,h-3.6,"#fffdf1");
      start('transform="translate(5 5) scale('+((w-10)/50)+' '+((h-10)/60)+')"');
      rect(0,0,50,60,["#f5bf77","#f8e9c5","#fd6935","#213942"][variant%4]);
      if (variant===0) {
        oval(30,21,14,14,"#eb451d");
        shape("M0 48L14 31 30 47 50 36V60H0Z",ink);
        shape("M0 40L24 20 37 41 46 35 50 39V60H0Z","#354ad4",fade(.78));
      } else if(variant===1){
        for(let i=0;i<4;i++)shape("M"+(i*12+2)+" 53v-27a10 10 0 0 1 10-10v28a10 10 0 0 1-10 9","#163f40");
        oval(13,13,9,9,"#fb4c14");
      } else if(variant===2) {
        oval(25,30,21,21,"#fff3d0");
        for(let j=0;j<5;j++)rect(0,30+j*5,50,2.1,ink);
      } else {
        rect(7,8,25,27,"#5366df");rect(24,18,20,33,"#fab743");oval(17,39,12,12,"#f25823");
      }
      end();rect(w+3,h-6,5,3,"#9da19e");
    });
  }
  function rail(a,b,n=9,height=25) {
    const [x1,y1]=a,[x2,y2]=b;
    const t=(x,y)=>[x,y-height];
    poly([a,b,t(...b),t(...a)],"#a0c8c8",fade(.17));
    line([a,b],ink,1,fade(.5));
    for (let i=0;i<=n;i++) {
      const p=[x1+(x2-x1)*i/n,y1+(y2-y1)*i/n];
      line([p,t(...p)],"#344849",i===0||i===n?1.8:1.2);
    }
    line([t(...a),t(...b)],ink,2.4);
  }
  function plant(u,v,z,s=1) {
    const [x,y]=pt(u,v,z);
    start('transform="translate('+x+' '+y+') scale('+s+')"');
    oval(8,1,20,6,"#535269",fade(.18));
    shape("M-13-16L-10 0Q0 7 10 0L13-16Z",grad("pot"));
    oval(0,-16,13,5,"#977e62");
    oval(0,-16,11.2,4,"#424e3e");
    for (let i=0;i<11;i++){
      const a=[-68,55,-34,13,-10,32,-49,68,-23,41,-6][i],l=[22,28,35,40,43,34,25,21,29,24,32][i];
      shape("M0 0Q-12 -14 0 -"+l+"Q11 -14 0 0",["#145141","#377e50","#91b251","#589649","#286d43","#729f36"][i%6],
        'transform="translate(0 -15) rotate('+a+')"');
    }
    end();
  }
  function person(u,v,z,shirt,mirror=false,s=1) {
    const [x,y]=pt(u,v,z);
    start('transform="translate('+x+' '+y+') scale('+(mirror?-s:s)+' '+s+')"');
    oval(5,0,11,3.2,"#48566e",fade(.19));
    line([[-5,0],[0,-18],[4,-2],[8,-2]],dark,4);
    line([[-7,0],[-4,0]],dark,3);
    shape("M-5-31Q0-35 5-30L6-16L-6-16Z",shirt);
    line([[-4,-29],[-8,-21],[-5,-17]],shirt,3.2);
    line([[5,-29],[8,-24],[12,-26]],"#c87d56",2.6);
    oval(0,-36,4.4,5.6,"#d69169");
    shape("M-4-32Q-10-43 0-42Q5-42 6-38L1-38L-1-33Z",ink);
    end();
  }
  const defs=[
    ["floor","#f3ecdd","#fffdf8","#e9e8e0"],["base","#cac9c6","#a4a8b0","#e1e0d8"],
    ["hall","#dadfe5","#f7f4eb","#d4d5d7"],["ivory","#fffdf1","#e4ddcd","#f4ebdc"],
    ["pot","#fff4c2","#d8ab77","#855338"],["glass","#d5edf0","#a9cdcf","#669499"],
    ["glassSide","#9bc4c8","#628d96","#2e525d"],["car","#fbffff","#a1bcc0","#eff6ef"]
  ];
  push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 700" role="group" aria-label="'+(zh?"展館立體動線圖":"Exhibition route map")+'" font-family="system-ui, sans-serif" stroke-linecap="round" stroke-linejoin="round"><defs>');
  for(const [key,a,b,c] of defs)push('<linearGradient id="fv-'+key+'" x1="0" y1="0" x2="1" y2="0.36"><stop stop-color="'+a+'"/><stop offset=".57" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>');
  push('<filter id="fv-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>');
  // Double plinth and the fan of shadow cast from the upper plate.
  const ground=tile(0,0,N,N,0);
  poly([[23,478],[397,253],[875,342],[969,476],[545,676]],"#83889e",fade(.21)+' filter="url(#fv-soft)"');
  poly(ground.map(([x,y])=>[x+14,y+24]),"#676c83",fade(.25)+' filter="url(#fv-soft)"');
  block(7,7,-25,424,424,10,["#dededf","#c5c5c6","#afaeb7"]);
  block(0,0,-17,N,N,17,[grad("floor"),"#e3dfd5","#c1c4ca"]);
  for(let i=1;i<=13;i++){
    line([pt(i*32,0),pt(i*32,N)],"#a4a39d",.8,fade(.33));
    line([pt(0,i*32),pt(N,i*32)],"#a4a39d",.8,fade(.33));
  }
  poly(edge([[0,0],[N,0],[N,127],[320,303],[223,345],[110,373],[0,328]],0),"#727784",fade(.2));
  poly(edge([[0,0],[N,0],[352,192],[286,308],[0,291]],0),"#777289",fade(.13));
  // A central screening wall encloses the stair and service core.
  block(105,105,0,140,140,H,[cream,"#cac7bc","#a3aab2"]);
  for(let i=0;i<15;i++) {
    block(248,128+i*7,0,6,2.6,158,["#ba9c7b","#ab8c6e","#5a5351"]);
    block(128+i*7,248,0,2.6,6,158,["#ba9c7b","#9b806d","#535253"]);
  }
  for(const [u,v] of [[50,318],[318,50],[205,309],[309,205],[271,271]]){
    depth(u,v,0,18,18,45);block(u,v,0,18,18,H,["#e0dfd9",grad("ivory"),"#bec2c9"]);
  }
  // Foyer information counter and lower cafe.
  person(136,280,0,"#2b4e8d",true);
  depth(101,300,0,86,24,14);
  block(101,300,0,86,24,25,[cream,"#f7e7ca","#bb693d"]);
  for(let j=0;j<16;j++) block(105+j*5,324,0,2,2,23,wood);
  block(98,298,24,92,31,3,stucco);
  block(128,312,27,16,3,12,metal);
  block(135,310,27,4,4,5,metal);
  plant(217,313,0,1.15);
  plant(87,322,0,.83);
  function table(u,v){
    const [x,y]=pt(u,v);
    oval(x+4,y,22,7,"#544f4e",fade(.18));
    oval(x,y,6,3,ink);line([[x,y],[x,y-19]],ink,2);
    oval(x,y-18,14,6,"#a36d47");oval(x,y-20,14,6,"#f0c38e");
    oval(x-4,y-23,3,2,cream);oval(x-4,y-23,2,1,"#884636");
    for(const i of [-1,1]){
      line([[x+i*20,y],[x+i*20,y-11]],ink,2.7);
      oval(x+i*20,y-12,6,3,"#d45029");
      oval(x+i*20,y-13,6,3,"#ef7f3b");
    }
  }
  table(317,142);table(310,207);plant(284,100,0,.88);
  person(342,221,0,"#bb4425",true);
  // Open atrium sculpture, a folded enamel ribbon on a stone plinth.
  depth(271,271,0,53,53,47);
  block(271,271,0,53,53,22,stucco);
  block(272,272,22,51,51,2,["#e7e4d7","#c9c4bc","#abb2b2"]);
  function fold(x,y,s) {
    start('transform="translate('+x+' '+y+') scale('+s+')"');
    poly([[-16,2],[12,5],[32,-4],[10,-11]],"#726077",fade(.3));
    poly([[-12,2],[6,3],[28,-55],[9,-58]],"#e93e0b");
    poly([[6,3],[17,-1],[36,-57],[28,-55]],"#ac2716");
    poly([[-35,-66],[28,-55],[36,-57],[-24,-72]],"#ffb13b");
    poly([[-35,-66],[-31,-50],[22,-38],[28,-55]],"#fd5e1f");
    poly([[-35,-66],[-20,-103],[-3,-97],[-15,-63]],"#ff7b22");
    poly([[-20,-103],[-3,-97],[15,-102],[-3,-109]],"#ffbf60");
    poly([[-3,-97],[15,-102],[3,-62],[-15,-63]],"#c72d0e");
    end();
  }
  fold(...pt(297,297,24),1.14);
  person(264,348,0,"#2f6686");
  person(311,348,0,"#f5ad3e",true,.97);
  plant(338,274,0,.75);
  block(414,414,-23,40,40,14,[cream,"#d3d0c7","#b6bbc0"]);
  block(409,409,-9,39,39,9,stucco);
  // A freestanding information totem by the foyer.
  depth(141,337,0,21,9,18);
  block(141,337,0,21,9,48,metal);
  wallAt(141,346,45,1,()=>{
    rect(1,-1,19,42,"#29454b");
    oval(10,7,2.6,2.6,"#e6f3e9");
    rect(8,13,4,13,"#e6f3e9");
    rect(5,30,11,1,"#e6f3e9");rect(5,34,6,1,"#e6f3e9");
  });
  // Two galleries joined by an upper walkway over the triangular lightwell.
  const upper=[[0,0],[N,0],[N,111],[111,N],[0,N]];
  const well=[[129,129],[280,129],[129,280]];
  const pathOf=(ps,z)=>"M"+coords(edge(ps,z))+"Z ";
  poly([pt(438,0,H),pt(438,111,H),pt(438,111,H-17),pt(438,0,H-17)],"#e7e4d8");
  poly([pt(0,438,H),pt(111,438,H),pt(111,438,H-17),pt(0,438,H-17)],"#bec4c9");
  poly([pt(111,438,H),pt(438,111,H),pt(438,111,H-17),pt(111,438,H-17)],grad("hall"));
  poly([pt(129,129,H),pt(129,280,H),pt(129,280,H-18),pt(129,129,H-18)],"#d4d1c6");
  poly([pt(129,129,H),pt(280,129,H),pt(280,129,H-18),pt(129,129,H-18)],"#adb4bf");
  const plate=pathOf(upper,H)+pathOf(well,H);
  shape(plate,grad("floor"),'fill-rule="evenodd"');
  push('<defs><clipPath id="fv-plate"><path d="'+plate+'" clip-rule="evenodd"/></clipPath></defs>');
  start('clip-path="url(#fv-plate)"');
  for(let i=1;i<=13;i++) {
    line([pt(i*32,0,H),pt(i*32,N,H)],"#959c9f",.7,fade(.34));
    line([pt(0,i*32,H),pt(N,i*32,H)],"#959c9f",.7,fade(.34));
  }
  poly(edge([[0,0],[0,N],[34,N],[33,36],[170,10],[N,10],[N,0]],H),"#796746",fade(.13));
  end();
  // Sawtooth exhibition walls. The prints are original screen-print motifs.
  for(const s of [-1,1]) {
    for(const [offset,width,height] of [[0,141,79],[145,119,95],[268,77,76]]) {
      if(s===1)block(offset,0,H,width,10,height,[cream, "#bdb6ab",grad("hall")]);
      else block(0,offset,H,10,width,height,[cream,grad("ivory"),"#b5b7b4"]);
    }
    for(const [off,z,w,h,v] of [[16,69,42,54,0],[74,69,40,54,1],[160,83,65,70,2],[275,61,43,46,3]]) {
      poster(s===1?off:10,s===1?10:off,H+z,s,w,h,s===1?(v+2)%4:v);
    }
  }
  depth(42,238,H,31,31);block(42,238,H,31,31,21,stucco);
  fold(...pt(57,253,H+21),.45);
  person(56,205,H,"#294e61",true,.92);
  plant(294,48,H,1);
  for(let i=0;i<4;i++)block(167+i*13,37,H,11,14,13,wood);
  person(233,48,H,"#b14727",true);
  rail(pt(129,129,H),pt(280,129,H),6,20);
  rail(pt(129,129,H),pt(129,280,H),6,20);
  rail(pt(129,280,H),pt(280,129,H),10,20);
  rail(pt(130,419,H),pt(419,130,H),21,21);
  line([pt(112,437,H-12),pt(437,112,H-12)],"#929dac",1.4);
  // The two glazed lift shafts share the same geometry, reflected east/west.
  function lift(mirror) {
    start(mirror?'transform="translate(1000 0) scale(-1 1)"':"");
    const a=14,b=340,w=60,d=70,top=H+84;
    const [A,B,C,D]=tile(a,b,w,d,0);
    const topOf=([x,y],z=top)=>[x,y-z];
    poly([A,B,C,D],"#41616d");
    for(const [ps,fill] of [[[A,D],"#b6d1d4"],[[A,B],"#91b6bd"]]){
      const [l,r]=ps;poly([l,r,topOf(r),topOf(l)],fill,fade(.9));
    }
    for(const p of [A,D,B,C])line([p,topOf(p)],"#23444e",3.2);
    for(const z of [0,H]){
      // Visible elevator door panels on each landing.
      wallAt(a+w,b+8,z+66,-1,()=>{
        rect(-2,-3,57,70,"#42636e");
        rect(1,0,51,66,grad("car"));
        rect(25,0,1.5,66,"#537379");
        rect(18,-8,14,5,ink);
        rect(22,-6,6,1.5,"#cbffcf");
      });
    }
    poly([D,C,topOf(C),topOf(D)],grad("glassSide"),fade(.89));
    poly([B,C,topOf(C),topOf(B)],grad("glass"),fade(.23));
    for(const p of [D,C,B])line([p,topOf(p)],"#254959",3);
    for(const [p,q] of [[C,D],[C,B]]) {
      const mid=(f,z)=>[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f-z];
      for(const k of [.33,.66])line([mid(k,p===C&&q===B?66:0),mid(k,q===B?H:top)],"#496e7b",1.6);
      for(const z of [0,69,111,H-6,H,top-13,top-4])line([topOf(p,z),topOf(q,z)],"#3b606b",z===H?4:2);
      for(const z of [84,123,204])poly([mid(.06,z),mid(.94,z+28),mid(.94,z+38),mid(.06,z+10)],cream,fade(.23));
    }
    block(a-3,b-3,top,w+6,d+6,8,[cream,"#dde5e0","#b2c0bb"]);
    block(a+7,b+8,top+8,w-14,d-16,3,metal);
    poly(tile(a+9,b+10,w-18,d-20,top+11),"#b3d4d5");
    for(let i=1;i<4;i++)line([pt(a+9+10*i,b+10,top+11),pt(a+9+10*i,b+60,top+11)],"#57868a",1.8);
    end();
  }
  lift(false);lift(true);
  plant(65,422,0,.86);plant(427,78,0,.7);
  const nodes=[pt(390,390),pt(88,390),pt(88,390,H),pt(390,88),pt(390,88,H),pt(88,88,H)];
  const links=[[0,1],[1,2],[2,5],[0,3],[3,4],[4,5],[2,4]];
  const chosen=result.route?.path??result.cut??[result.ask];
  const cAt=i=>i===result.ask?blue:colors[states[i]];
  const bold=i=>chosen.includes(i)||i===focus;
  const style=i=>states[i]==="+"?"":states[i]==="-"?'stroke-dasharray="2 10"':'stroke-dasharray="12 11"';
  const seq=links.map((e,i)=>i).sort((a,b)=>Number(bold(a))-Number(bold(b)));
  for(const i of seq) {
    const ps=links[i].map(k=>nodes[k]);
    if(bold(i))line(ps,cAt(i),24,fade(.16));
    line(ps,"#fffef9",bold(i)?13:10,fade(.92));
  }
  for(const i of seq) {
    const ps=links[i].map(k=>nodes[k]);
    line(ps,cAt(i),bold(i)?7.5:5.8,style(i));
  }
  for(const [i,[x,y]] of nodes.entries()){
    oval(x,y,11,11,cream,'stroke="'+ink+'" stroke-width="3"');
    oval(x,y,4.5,4.5,ink);
  }
  // Signage is level in screen space to keep place names legible at small sizes.
  function tag(x,y,txt,w,h=34,fill=cream,fg=ink,f=19) {
    rect(x-w/2,y-h/2+2,w,h,"#233434",h/2,fade(.13));
    rect(x-w/2,y-h/2,w,h,fill,h/2);
    label(x,y+6,txt,f,fg,700);
  }
  line([[500,155],[500,60]],ink,1.7);
  tag(500,42,zh?"版畫展":"Print show",zh?105:144,39,ink,cream,22);
  line([[500,608],[500,633]],ink,1.7);
  tag(500,649,zh?"入口":"Entrance",zh?87:131,39,ink,cream,22);
  for(const side of [-1,1]) {
    const X=t=>500+side*t;
    const west=side===-1;
    line([[X(311),291],[X(368),258],[X(394),258]],ink,1.3);
    tag(X(428),258,zh?(west?"閣樓":"平台"):(west?"Loft":"Deck"),83);
    line([[X(311),474],[X(369),515],[X(389),515]],ink,1.3);
    tag(X(428),515,zh?(west?"西廳":"東廳"):(west?"West":"East"),86);
  }
  push('<style>.fv-control{cursor:pointer;outline:none}.fv-control:focus-visible .fv-ring,.fv-control:hover .fv-ring{stroke:#142e35;stroke-width:3;opacity:1}</style>');
  for(let i=0; i<links.length; i++) {
    const [p,q]=links[i].map(k=>nodes[k]),x=(p[0]+q[0])/2,y=(p[1]+q[1])/2;
    const color=cAt(i), accent=i===result.ask||i===focus, r=accent?23:20;
    const caption=words[i]+" · "+status[states[i]];
    start('class="fv-control" data-edge="'+i+'" role="button" tabindex="0" aria-label="'+(i+1)+' '+caption+'" transform="translate('+x+' '+y+')"');
    push("<title>"+caption+"</title>");
    oval(0,0,31,31,"transparent");
    if(i===1||i===4)tag(i===1?-88:88,0,words[i],zh?98:112,34,color,cream,19);
    oval(0,0,r+7,r+7,"none",'class="fv-ring" stroke="'+color+'" stroke-width="2.5" opacity="'+(accent?1:0)+'"');
    oval(0,2,r+2,r+2,ink,fade(.15));
    oval(0,0,r,r,color,'stroke="#fff" stroke-width="3.5"');
    label(0,8,String(i+1),23,"#fff",790);
    end();
  }
  push("</svg>");
  return out.join("");
}

const $ = id => document.getElementById(id);
const esc = s => String(s??"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const field = (label,key,value,type="text",extra="") => '<label class="'+key+'">'+label+'<input data-key="'+key+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const select = (label,key,value,items) => '<label class="'+key+'">'+label+'<select data-key="'+key+'">'+items.map(([v,t])=>'<option value="'+v+'" '+(value==v?'selected':'')+'>'+t+'</option>').join("")+'</select></label>';
const seconds='min="0" max="3600" step="1"';
const title='maxlength="30"';
const resetCopy=()=>JSON.parse(JSON.stringify(sample));
let current=resetCopy();
let checked=null;
function readRows(id) {
  return Array.from($(id).children).map(row=>{
    const vals={};
    for(const el of row.querySelectorAll('[data-key]')) {
      const k=el.dataset.key;
      const v=el.value.trim();
      vals[k]=el.type==="number"||k==="hands" ? v===""?NaN:Number(v) : k==="skills"?v.split(",").map(s=>s.trim()).filter(Boolean):v;
    }
    return vals;
  });
}
function read() {
  return {walk:$("walk").value===""?NaN:Number($("walk").value),cues:readRows("cues"),dressers:readRows("dressers")};
}
function newRow(kind,r,index) {
  const n=document.createElement("div"); n.className="row "+kind;
  n.setAttribute("role","group");
  n.setAttribute("aria-label",(kind==="cue"?"Cue ":"Dresser ")+(index+1));
  n.innerHTML=kind==="cue"
    ? field("Cue name","name",r.name,"text",title)+select("Side","side",r.side,[["L","L"],["R","R"]])
      +field("Start (s)","start",r.start,"number",seconds)+field("End (s)","end",r.end,"number",seconds)
      +field("Skill","skill",r.skill,"text",title)+select("Dressers","hands",r.hands,[[1,"1"],[2,"2"]])
    : field("Dresser name","name",r.name,"text",title)+field("Skills","skills",r.skills.join(", "),"text",'maxlength="190"')+
      field("From (s)","from",r.from,"number",seconds)+field("Until (s)","to",r.to,"number",seconds);
  const button=document.createElement("button");
  button.type="button";button.textContent="Remove";
  button.dataset.remove=kind;
  button.setAttribute("aria-label","Remove "+kind+" "+(index+1));
  button.addEventListener("click",()=>{
    current=read();current[kind==="cue"?"cues":"dressers"].splice(index,1);
    render();dirty();$(kind==="cue"?"addCue":"addDresser").focus();
  });
  n.append(button);return n;
}
function render() {
  $("walk").value=current.walk;
  $("cues").replaceChildren(...current.cues.map((c,i)=>newRow("cue",c,i)));
  $("dressers").replaceChildren(...current.dressers.map((d,i)=>newRow("dresser",d,i)));
  $("addCue").disabled=current.cues.length>=LIMITS.cues;
  $("addDresser").disabled=current.dressers.length>=LIMITS.dressers;
}
function status(state,title,summary,entries=[]) {
  const node=$("result");node.dataset.state=state;
  node.innerHTML="<h2>"+esc(title)+"</h2><p>"+esc(summary)+"</p>"+(entries.length?"<ul>"+entries.map(([a,b,c])=>
    "<li><strong>"+esc(a)+"</strong><span>"+esc(b)+"</span><span>"+esc(c)+"</span></li>").join("")+"</ul>":"");
}
function dirty() {
  checked=null;$("export").disabled=true;
  status("pending","Plan changed","Check the plan to refresh assignments or download a report.");
}
const stage = r => "Stage "+(r.side==="L"?"left":"right")+" · "+r.start+"–"+r.end+" s";
function checkPlan() {
  const plan=read();checked=null;$("export").disabled=true;
  try {
    const result=solve(plan);
    checked={schema:"wardrobe-callboard/1",plan,result};$("export").disabled=false;
    if(result.status==="ready") {
      status("ready","All "+result.assignments.length+" cues covered","Each assignment meets its skill, staffing, availability and travel limits.",
        result.assignments.slice().sort((a,b)=>a.start-b.start).map(r=>[r.name,stage(r),r.dressers.join(" + ")]));
    } else {
      const n=result.witness.length;
      status("blocked",n===1?"One cue cannot be staffed":n+" cues cannot be staffed together",
        n===1?"No eligible crew can cover this cue. Review skills, availability or crew size.":
        "These cues alone are impossible. Remove any one from this set and the remaining cues in the set can be staffed.",
        result.witness.map(r=>[r.name,stage(r),r.possibleCrews+" eligible "+(r.possibleCrews===1?"crew":"crews")+" in isolation"]));
    }
  } catch(e) {
    if(e instanceof RangeError)status("pending","Check exceeded search budget","Split the plan into a shorter section or reduce the pairs of dressers.");
    else status("invalid","Fix the plan",e.message);
  }
}
function applySample(jam) {
  current=resetCopy();if(jam)current.cues.push({...jamCue});render();checkPlan();
}
$("load").addEventListener("click",()=>applySample(false));
$("jam").addEventListener("click",()=>applySample(true));
$("addCue").addEventListener("click",()=>{
  current=read();if(current.cues.length>=LIMITS.cues)return;
  current.cues.push({name:"",side:"L",start:"",end:"",skill:"",hands:1});
  render();dirty();$("cues").lastChild.querySelector("[data-key=name]").focus();
});
$("addDresser").addEventListener("click",()=>{
  current=read();if(current.dressers.length>=LIMITS.dressers)return;
  current.dressers.push({name:"",skills:[],from:"",to:""});
  render();dirty();$("dressers").lastChild.querySelector("[data-key=name]").focus();
});
for(const id of ["cues","dressers","walk"]) { $(id).addEventListener("input",dirty);$(id).addEventListener("change",dirty); }
$("run").addEventListener("submit",e=>{e.preventDefault();checkPlan();});
$("export").addEventListener("click",()=>{
  if(!checked)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(checked,null,2)+"\n"],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="wardrobe-check.json";document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
applySample(false);


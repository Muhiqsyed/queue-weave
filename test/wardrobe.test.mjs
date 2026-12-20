import {test} from "node:test";
import assert from "node:assert/strict";
import {sample,jamCue,solve,validate} from "../src/solver.mjs";
const clone=p=>structuredClone(p);
const blocked = p => solve(p).status==="blocked";
const dresser = (name, skills = ["Fit"], from=0, to=120) => ({name,skills,from,to});
const cue = (name, start, end, side="L", skill="Fit", hands=1) => ({name,start,end,side,skill,hands});
const plan = (dressers, cues, walk=12) => ({dressers,cues,walk});

test("sample allocates pair and enforces cross-stage buffer",()=>{
  const r=solve(sample);
  assert.equal(r.status,"ready");
  assert.deepEqual(r.assignments.map(x=>x.dressers),[["Ivo","Cel"],["Mara"],["Ivo"]]);
});
test("jam isolates two interacting cues and each alone is feasible",()=>{
  const p=clone(sample);p.cues.push(jamCue);
  const r=solve(p);
  assert.equal(r.status,"blocked");
  assert.deepEqual(r.witness.map(x=>x.name),["Coat swap","Cape fitting"]);
  for (const c of r.witness) assert.equal(blocked({...p,cues:[c]}),false);
});
test("overlap vs equal boundary, and exact travel threshold",()=>{
  const d=[dresser("A")];
  assert.equal(blocked(plan(d,[cue("One",10,20),cue("Two",20,30)])),false);
  assert.equal(blocked(plan(d,[cue("One",10,21),cue("Two",20,30)])),true);
  assert.equal(blocked(plan(d,[cue("One",10,20),cue("Two",31,40,"R")])),true);
  assert.equal(blocked(plan(d,[cue("One",10,20),cue("Two",32,40,"R")])),false);
});
test("may not assign partial availability or substitute an unrelated skill",()=>{
  const r=solve(plan([dresser("A",["Fit"],11,60),dresser("B",["Other"],0,60)],[cue("One",10,20)]));
  assert.equal(r.status,"blocked"); assert.equal(r.witness[0].possibleCrews,0);
  assert.deepEqual(solve(plan([dresser("A",["fIT"],10,20)],[cue("One",10,20)])).assignments[0].dressers,["A"]);
});
test("three pairwise feasible cues can be collectively impossible",()=>{
  const r=solve(plan([dresser("A"),dresser("B")],[cue("One",10,30),cue("Two",14,28),cue("Three",18,32)]));
  assert.equal(r.status,"blocked");assert.equal(r.witness.length,3);
});
test("search backtracks rather than committing first available crew",()=>{
  const d=[dresser("Jill",["Fit","Pin"]),dresser("Kai",["Fit"]),dresser("Lou",["Pin"])];
  const c=[cue("One",10,25),cue("Two",20,30,"L","Pin",2)];
  assert.deepEqual(solve(plan(d,c)).assignments.map(x=>x.dressers),[["Kai"],["Jill","Lou"]]);
});
test("validation rejects equal times, duplicates, malformed input and excessive size",()=>{
  const p=clone(sample);
  assert.throws(()=>solve({...p,walk:NaN}),/whole seconds/);
  assert.throws(()=>solve({...p,cues:[cue("One",10,10)]}),/end must be later/);
  assert.throws(()=>solve({...p,cues:[cue("Hat",0,1),cue("hat",10,20)]}),/names must be unique/);
  assert.throws(()=>validate({...p,dressers:Array(8).fill(p.dressers[0])}),/1–7/);
});
function brute(p) {
  const rows=p.cues, earlier=[];
  function recur(i) {
    if(i===rows.length)return true;
    const c=rows[i];
    const eligible=p.dressers.filter(d=>d.skills.includes(c.skill)&&c.start>=d.from&&c.end<=d.to);
    for(let j=0;j<eligible.length;j++){
      for(let k=-1;k<eligible.length;k++){
        if(c.hands===1?k!==-1:k<=j)continue;
        const picked=k===-1?[eligible[j]]:[eligible[j],eligible[k]];
        const clashes=earlier.some(([other,staff])=>{
          if(!staff.some(d=>picked.includes(d)))return false;
          const [prior,next]=other.start<=c.start?[other,c]:[c,other];
          return next.start-prior.end < (prior.side===next.side?0:p.walk);
        });
        if(!clashes){earlier.push([c,picked]);if(recur(i+1))return true;earlier.pop();}
      }
    }
    return false;
  }
  return recur(0);
}
test("matches exhaustive independent oracle on 480 seeded small plans and each witness is irreducible",()=>{
  let state=672123;
  function rand(n){state=(Math.imul(1664525,state)+1013904223)>>>0;return (state>>>8)%n;}
  for(let i=0;i<480;i++) {
    const d=Array.from({length:1+rand(4)},(_,j)=>dresser("D"+j,[["Fit"],["Pin"],["Fit","Pin"]][rand(3)],rand(8),24+rand(22)));
    const c=Array.from({length:1+rand(6)},(_,j)=>{const t=rand(28);return cue("C"+j,t,t+1+rand(10),rand(2)?"L":"R",rand(2)?"Fit":"Pin",1+rand(2));});
    const p=plan(d,c,rand(8)),r=solve(p);
    assert.equal(r.status==="ready",brute(p),"seeded plan "+i);
    if(r.status==="blocked"){
      assert.equal(brute({...p,cues:r.witness}),false);
      for(const w of r.witness) assert.equal(brute({...p,cues:r.witness.filter(v=>v!==w)}),true);
    }
  }
});


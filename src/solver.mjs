// Exact small-instance search for assigning wardrobe dressers to fixed cues.
export const LIMITS = { cues: 12, dressers: 7, seconds: 3600 };
const token = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,29}$/;
const check = (condition, message) => { if (!condition) throw new Error(message); };
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
export const sample = {
  walk: 12,
  dressers: [
    { name: "Mara", skills: ["Fasten"], from: 0, to: 120 },
    { name: "Ivo", skills: ["Fit"], from: 0, to: 120 },
    { name: "Cel", skills: ["Fit", "Fasten"], from: 0, to: 65 }
  ],
  cues: [
    { name: "Coat swap", side: "L", start: 20, end: 40, skill: "Fit", hands: 2 },
    { name: "Harness reset", side: "R", start: 35, end: 55, skill: "Fasten", hands: 1 },
    { name: "Glove fitting", side: "R", start: 60, end: 80, skill: "Fit", hands: 1 }
  ]
};
export const jamCue = { name: "Cape fitting", side: "L", start: 38, end: 48, skill: "Fit", hands: 1 };

export function validate(plan) {
  const { dressers, cues, walk } = plan;
  const unique = rows => new Set(rows.map(r => r.name.trim().toLowerCase())).size === rows.length;
  const validName = n => typeof n === "string" && token.test(n.trim());
  check(integer(walk, 0, 120), "Cross-stage walk must be 0–120 whole seconds.");
  check(Array.isArray(dressers) && dressers.length && dressers.length <= LIMITS.dressers, "Use 1–7 dressers.");
  check(Array.isArray(cues) && cues.length && cues.length <= LIMITS.cues, "Use 1–12 cues.");
  dressers.forEach((d,i) => {
    check(validName(d.name), "Dresser "+(i+1)+": use a name with 1–30 letters, digits, spaces, dots, dashes or underscores.");
    check(Array.isArray(d.skills) && d.skills.length && d.skills.length <= 6 && d.skills.every(validName), d.name+": enter one to six comma-separated skills.");
    check(integer(d.from,0,3599) && integer(d.to,1,3600) && d.to>d.from, d.name+": availability must end after it starts (0–3600 seconds).");
  });
  cues.forEach((c,i) => {
    check(validName(c.name), "Cue "+(i+1)+": use a name with 1–30 letters, digits, spaces, dots, dashes or underscores.");
    check(c.side==="L" || c.side==="R", c.name+": pick a stage side.");
    check(validName(c.skill), c.name+": enter a skill.");
    check(integer(c.start,0,3599) && integer(c.end,1,3600) && c.end>c.start, c.name+": end must be later than start (0–3600 seconds).");
    check(integer(c.hands,1,2), c.name+": use one or two dressers.");
  });
  check(unique(dressers), "Dresser names must be unique.");
  check(unique(cues), "Cue names must be unique.");
}

export function solve(plan) {
  validate(plan);
  const {dressers,cues,walk} = plan;
  let comparisons=0;
  const norm = s => s.trim().toLowerCase();
  const options = cues.map(c => {
    const eligible = dressers.map((d,i) =>
      d.skills.some(s=>norm(s)===norm(c.skill)) && d.from<=c.start && c.end<=d.to ? i : -1).filter(i=>i>=0);
    return c.hands===1 ? eligible.map(i=>1<<i) :
      eligible.flatMap((i,j)=>eligible.slice(j+1).map(k=>(1<<i)|(1<<k)));
  });
  const blocks = cues.map(a=>cues.map(b=>{
    const gap=a.side===b.side?0:walk;
    return a.end+gap>b.start && b.end+gap>a.start;
  }));
  function feasible(ids) {
    const assigned=Array(cues.length).fill(0);
    const fail=new Set();
    function visit(todo) {
      if (!todo.length) return true;
      const signature=todo.map(i=>i+":"+assigned.reduce((mask,v,j)=>mask|(blocks[i][j]?v:0),0)).join("|");
      if (fail.has(signature)) return false;
      let pick=-1, masks=null;
      for (const i of todo) {
        const blocked=assigned.reduce((mask,v,j)=>mask|(blocks[i][j]?v:0),0);
        const allowed=options[i].filter(mask=>(mask&blocked)===0);
        if (!allowed.length) { fail.add(signature); return false; }
        if (masks===null || allowed.length<masks.length) { pick=i;masks=allowed; }
      }
      const rest=todo.filter(i=>i!==pick);
      for(const mask of masks) {
        assigned[pick]=mask;
        comparisons++;
        if(comparisons>175000) throw new RangeError("Search budget exceeded");
        if(visit(rest)) return true;
        assigned[pick]=0;
      }
      fail.add(signature);
      return false;
    }
    return visit(ids) ? assigned : null;
  }
  const all=cues.map((_,i)=>i);
  const assignment=feasible(all);
  if(assignment) return { status:"ready", assignments:cues.map((c,i)=>({ ...c, dressers:dressers.filter((_,j)=>assignment[i]&(1<<j)).map(d=>d.name) })), comparisons };
  let witness=all.slice();
  for(const i of all) {
    const smaller=witness.filter(j=>j!==i);
    if(!feasible(smaller)) witness=smaller;
  }
  return {status:"blocked", witness:witness.map(i=>({name:cues[i].name, possibleCrews: options[i].length, ...cues[i]})), comparisons};
}


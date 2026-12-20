import fs from "node:fs";
const src=n=>fs.readFileSync(new URL("src/"+n, import.meta.url),"utf8");
const engine=src("solver.mjs").replace(/^export /gm,"");
const page=src("page.html").replace("__CSS__",()=>src("style.css")).replace("__JS__",()=>engine+"\n"+src("ui.js"));
fs.mkdirSync(new URL("dist/",import.meta.url),{recursive:true});
fs.writeFileSync(new URL("dist/index.html",import.meta.url),page);
console.log("Wrote dist/index.html");


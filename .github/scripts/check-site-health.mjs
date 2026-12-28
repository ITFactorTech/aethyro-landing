#!/usr/bin/env node
// Site-health check: internal links resolve, public pages carry title+
// description+canonical, sitemap covers public pages, model naming has
// no known-stale variants. Zero dependencies; run: node this file.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
const root = process.cwd();
const pub = readdirSync(root).filter(f => f.endsWith(".html") && f !== "404.html")
  .concat(["blog/index.html","blog/local-ai-for-families-and-small-businesses.html",
           "blog/test-your-ai-connection-critical-for-families-and-small-businesses.html",
           "app/newsletter.html"]);
let fail = 0; const bad = (f,m)=>{console.log(`FAIL ${f}: ${m}`);fail++;};
const sitemap = readFileSync(join(root,"sitemap.xml"),"utf8");
for (const f of pub) {
  const s = readFileSync(join(root,f),"utf8");
  if (!/<title>[^<]+<\/title>/.test(s)) bad(f,"missing title");
  if (!/name="description" content="[^"]+"/.test(s)) bad(f,"missing meta description");
  if (!/rel="canonical"/.test(s)) bad(f,"missing canonical");
  const url = f==="blog/index.html" ? "https://aethyro.com/blog/" : `https://aethyro.com/${f}`;
  if (f!=="index.html" && !sitemap.includes(url)) bad(f,"not in sitemap.xml");
  for (const m of s.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    let p = m[1]; if (p==="/") p="/index.html"; if (p.endsWith("/")) p+="index.html";
    if (!existsSync(join(root,p))) bad(f,`broken internal link ${m[1]}`);
  }
  if (/Claude Opus 5(?!\.5)/.test(s)) bad(f,"stale model name: Claude Opus 5");
  for (const stale of ["claude-opus-5\"","Sonnet 4.6","claude-sonnet-4-6"])
    if (s.includes(stale)) bad(f,`stale model name: ${stale.trim()}`);
}
console.log(fail ? `site-health: ${fail} failure(s)` : `site-health: PASS (${pub.length} public pages)`);
process.exit(fail ? 1 : 0);

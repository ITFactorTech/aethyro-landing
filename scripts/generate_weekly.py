#!/usr/bin/env python3
"""Weekly Aethyro content generator (draft-only).

Adapted from pasted plan: stdlib only, escaped rendering (model returns
plain-text sections, never raw HTML), provider-agnostic OpenAI-compatible
endpoint, hard token cap, no-key dry-run fixture, writes to content/draft/
only -- publishing (blog/, posts.json, newsletter) stays a human merge.
"""
import argparse, datetime, html, json, os, re, sys, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

FEEDS=["https://huggingface.co/blog/feed.xml","https://openai.com/blog/rss.xml",
       "https://hnrss.org/newest?q=AI+agent+OR+LLM&points=50"]
MAX_TOKENS=2500  # hard cap per run; one call only
ATTRIBUTION='<footer class="aethyro-auto"><p><em>Written weekly autonomously by Aethyro.</em></p></footer>'

def slugify(s):
    s=re.sub(r"[^a-z0-9]+","-",s.lower()).strip("-")
    return (s[:80].strip("-") or "weekly-update")

def fetch_signals(limit=5, opener=None):
    items=[]
    for url in FEEDS:
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"aethyro-weekly/1.0"})
            raw=(opener or urllib.request.urlopen)(req,timeout=15).read(2_000_000)
            root=ET.fromstring(raw)
        except Exception as e:
            print(f"feed skipped {url}: {e}",file=sys.stderr); continue
        for entry in list(root.iter("item"))[:limit]+list(root.iter("{http://www.w3.org/2005/Atom}entry"))[:limit]:
            def txt(tag):
                el=entry.find(tag) or entry.find("{http://www.w3.org/2005/Atom}"+tag)
                return (el.text or "").strip() if el is not None and el.text else ""
            link=txt("link")
            if not link:
                el=entry.find("{http://www.w3.org/2005/Atom}link")
                link=el.get("href","") if el is not None else ""
            if txt("title") and link.startswith("https://"):
                items.append({"title":txt("title")[:200],"link":link[:500],
                              "summary":re.sub(r"<[^>]+>","",txt("description") or txt("summary"))[:300]})
    return items[:15]

def validate(data):
    for k in ("slug","blog_title","blog_summary","sections","dispatch"):
        if k not in data: raise ValueError(f"missing {k}")
    if not isinstance(data["sections"],list) or not 1<=len(data["sections"])<=8:
        raise ValueError("sections must be 1..8")
    for s in data["sections"]:
        if not isinstance(s.get("heading"),str) or not isinstance(s.get("paragraphs"),list):
            raise ValueError("bad section")
        if len(s["heading"])>160 or any(not isinstance(p,str) or len(p)>3000 for p in s["paragraphs"]):
            raise ValueError("section too large")
    if len(data["blog_title"])>160 or len(data["blog_summary"])>300 or len(data["dispatch"])>6000:
        raise ValueError("field too large")
    data["slug"]=slugify(data["slug"]); return data

def generate(signals,date_str):
    base=os.environ.get("LLM_BASE_URL","https://api.openai.com/v1").rstrip("/")
    key=os.environ.get("LLM_API_KEY") or os.environ.get("OPENAI_API_KEY")
    if not key: raise SystemExit("no LLM_API_KEY/OPENAI_API_KEY; use --dry-run")
    body={"model":os.environ.get("LLM_MODEL","gpt-4o-mini"),"max_tokens":MAX_TOKENS,
      "response_format":{"type":"json_object"},"messages":[
      {"role":"system","content":"Write for Aethyro: sharp, practical, anti-hype. Output ONLY JSON keys slug,blog_title,blog_summary,sections[{heading,paragraphs[] plain text, no HTML}],dispatch (plain text). Cite signal links inline as plain URLs."},
      {"role":"user","content":f"Date:{date_str}\nSignals:\n{json.dumps(signals)}"}]}
    req=urllib.request.Request(base+"/chat/completions",data=json.dumps(body).encode(),
        headers={"Authorization":f"Bearer {key}","Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=120) as r:
        resp=json.load(r)
    return validate(json.loads(resp["choices"][0]["message"]["content"]))

FIXTURE={"slug":"Weekly Fixture <script>alert(1)</script>","blog_title":"Fixture <b>Title</b> & Co",
 "blog_summary":"Dry-run summary <em>x</em>","sections":[{"heading":"What mattered","paragraphs":["Fixture paragraph with <script>alert(1)</script> must render escaped."]}],
 "dispatch":"Fixture dispatch.\n\nOverhyped vs real: fixture."}

def render(data,date_str):
    e=html.escape
    secs="".join(f"<h2>{e(s['heading'])}</h2>"+"".join(f"<p>{e(p)}</p>" for p in s["paragraphs"]) for s in data["sections"])
    blog=f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>{e(data['blog_title'])} — Aethyro</title>
<meta name="description" content="{e(data['blog_summary'],quote=True)}"/>
<link rel="canonical" href="https://aethyro.com/blog/{data['slug']}.html"/>
<meta name="robots" content="noindex, nofollow"/><!-- draft: flip on publish -->
<link rel="icon" href="/favicon.svg" type="image/svg+xml"/>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700;800&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet"/>
<style>body{{font-family:'Space Grotesk',system-ui,sans-serif;background:#030303;color:#f0f0f0;line-height:1.6;max-width:760px;margin:0 auto;padding:2rem 1rem}}a{{color:#00d4ff}}</style>
</head><body><article><h1>{e(data['blog_title'])}</h1>
<p><time datetime="{date_str}">{date_str}</time></p>{secs}{ATTRIBUTION}</article></body></html>
"""
    dispatch="".join(f"<p>{e(p)}</p>" for p in data["dispatch"].split("\n\n"))+ATTRIBUTION+"\n"
    entry={"slug":data["slug"],"title":data["blog_title"],"description":data["blog_summary"],
      "date":datetime.date.fromisoformat(date_str).strftime("%B %d, %Y"),
      "path":f"/blog/{data['slug']}.html","url":f"https://aethyro.com/blog/{data['slug']}.html"}
    return blog,dispatch,entry

def write_outputs(data,date_str,out=Path("content/draft")):
    blog,dispatch,entry=render(data,date_str); out.mkdir(parents=True,exist_ok=True)
    (out/f"{date_str}-{data['slug']}.html").write_text(blog)
    (out/f"{date_str}-dispatch.html").write_text(dispatch)
    (out/f"{date_str}-posts-entry.json").write_text(json.dumps(entry,indent=2))
    return entry

if __name__=="__main__":
    ap=argparse.ArgumentParser(); ap.add_argument("--dry-run",action="store_true")
    ap.add_argument("--date",default=datetime.date.today().isoformat()); a=ap.parse_args()
    data=validate(dict(FIXTURE)) if a.dry_run else generate(fetch_signals(),a.date)
    print(write_outputs(data,a.date))

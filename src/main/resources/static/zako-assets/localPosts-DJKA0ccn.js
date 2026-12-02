import{p as c,i as g,k as m,l as u}from"./index-BHcMvz7x.js";const d=`---
title: Hello, World!
date: 2026-11-27T08:00:00+08:00
demo: true
tag: "随笔"
picture: ./{blog}/pic.png
---

## Markdown - HTML

**后端**

- Spring Boot
- PostgreSQL

**前端**

- Linear 玻璃层级
- Still / Form 滚动节奏
- Osmo 微交互
- Pier Gorelli 性能策略
- WebGL 液态玻璃

## Hello.java
> src/main/java/com.imzako.zako/Hello.java
\`\`\`java
package com.imzako.zako;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class Hello {
    @GetMapping("hello")
    public String SayHello(){
        return "Hello, SpringBoot!";
    }

}
\`\`\`
> <a href = "https://www.imzako.com/api/hello" target="_blank">https://www.imzako.com/api/hello</a>

## Git 仓库
> 此网站公开了 <a href="https://git.imzako.com/Cherry/zako" target="_blank" rel="noopener noreferrer">部分代码</a>`,b="/zako-assets/pic-DWxyRswq.png",w=Object.assign({"../content/Hello-World.md":d}),h=Object.assign({"../content/Hello-World/pic.png":b});let s;function f(){if(s)return s;const r=Object.entries(w).map(([t,n])=>{const{metadata:e,body:l}=c(n),o=t.split("/").pop().replace(/\.md$/,""),a=typeof e.slug=="string"?e.slug:o;if(!a||/[/?#]/.test(a))throw new Error(`${o}.md 的 slug 不能包含 /、? 或 #。`);const p=typeof e.title=="string"?e.title:o,i=e.date??e.publishedAt??"1970-01-01T00:00:00Z";if(typeof i!="string"||Number.isNaN(Date.parse(i)))throw new Error(`${o}.md 需要有效的 date 或 publishedAt。`);return{id:a,slug:a,title:p,content:l,excerpt:typeof e.excerpt=="string"?e.excerpt:"",tags:u({...e,content:n}),publishedAt:i,readingMinutes:Math.max(1,Math.ceil(l.length/400)),picture:g(m(e),o,h),...typeof e.coverUrl=="string"?{coverUrl:e.coverUrl}:{},demo:e.demo===!0}}).sort((t,n)=>Date.parse(n.publishedAt)-Date.parse(t.publishedAt)||t.slug.localeCompare(n.slug));if(new Set(r.map(t=>t.slug)).size!==r.length)throw new Error("Markdown 文章的 slug 不能重复。");return s=r,r}export{f as getLocalPosts};

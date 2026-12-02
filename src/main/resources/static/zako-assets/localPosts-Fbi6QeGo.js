import{p as c,i as g,k as m,l as u}from"./index-ziBeOG0S.js";const d=`---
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
> 此网站公开了 [部分代码](https://git.imzako.com/Cherry/zako)`,w="/zako-assets/pic-DWxyRswq.png",b=Object.assign({"../content/Hello-World.md":d}),h=Object.assign({"../content/Hello-World/pic.png":w});let s;function f(){if(s)return s;const r=Object.entries(b).map(([e,n])=>{const{metadata:t,body:l}=c(n),o=e.split("/").pop().replace(/\.md$/,""),a=typeof t.slug=="string"?t.slug:o;if(!a||/[/?#]/.test(a))throw new Error(`${o}.md 的 slug 不能包含 /、? 或 #。`);const p=typeof t.title=="string"?t.title:o,i=t.date??t.publishedAt??"1970-01-01T00:00:00Z";if(typeof i!="string"||Number.isNaN(Date.parse(i)))throw new Error(`${o}.md 需要有效的 date 或 publishedAt。`);return{id:a,slug:a,title:p,content:l,excerpt:typeof t.excerpt=="string"?t.excerpt:"",tags:u({...t,content:n}),publishedAt:i,readingMinutes:Math.max(1,Math.ceil(l.length/400)),picture:g(m(t),o,h),...typeof t.coverUrl=="string"?{coverUrl:t.coverUrl}:{},demo:t.demo===!0}}).sort((e,n)=>Date.parse(n.publishedAt)-Date.parse(e.publishedAt)||e.slug.localeCompare(n.slug));if(new Set(r.map(e=>e.slug)).size!==r.length)throw new Error("Markdown 文章的 slug 不能重复。");return s=r,r}export{f as getLocalPosts};

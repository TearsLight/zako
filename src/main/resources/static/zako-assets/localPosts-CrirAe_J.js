import{p as g,i as c,k as m,l as u}from"./index-CwOknzwG.js";const d=`---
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class Hello {

    @GetMapping("Hello")
    public String GetSayHello(){
        return "GetMethod Hello, SpringBoot!";
    }
    @PostMapping("Hello")
    public String PostSayHello(){
        return "PostMethod: Hello, SpringBoot!";
    }

}

\`\`\`
> <a href = "https://www.imzako.com/api/Hello">https://www.imzako.com/api/Hello</a>

## Git 仓库
> 此网站公开了 [部分代码](https://git.imzako.com/Cherry/zako)`,w="/zako-assets/pic-DWxyRswq.png",b=Object.assign({"../content/Hello-World.md":d}),h=Object.assign({"../content/Hello-World/pic.png":w});let s;function f(){if(s)return s;const r=Object.entries(b).map(([n,e])=>{const{metadata:t,body:l}=g(e),o=n.split("/").pop().replace(/\.md$/,""),i=typeof t.slug=="string"?t.slug:o;if(!i||/[/?#]/.test(i))throw new Error(`${o}.md 的 slug 不能包含 /、? 或 #。`);const p=typeof t.title=="string"?t.title:o,a=t.date??t.publishedAt??"1970-01-01T00:00:00Z";if(typeof a!="string"||Number.isNaN(Date.parse(a)))throw new Error(`${o}.md 需要有效的 date 或 publishedAt。`);return{id:i,slug:i,title:p,content:l,excerpt:typeof t.excerpt=="string"?t.excerpt:"",tags:u({...t,content:e}),publishedAt:a,readingMinutes:Math.max(1,Math.ceil(l.length/400)),picture:c(m(t),o,h),...typeof t.coverUrl=="string"?{coverUrl:t.coverUrl}:{},demo:t.demo===!0}}).sort((n,e)=>Date.parse(e.publishedAt)-Date.parse(n.publishedAt)||n.slug.localeCompare(e.slug));if(new Set(r.map(n=>n.slug)).size!==r.length)throw new Error("Markdown 文章的 slug 不能重复。");return s=r,r}export{f as getLocalPosts};

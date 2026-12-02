import{p as g,d as c}from"./index-DRQp4yDL.js";const d=`---
title: Hello, World!
date: 2026-11-27T08:00:00+08:00
demo: true
tag: "随笔"
---
## Markdown - HTML
**后端**

+ Spring Boot
+ PostgreSQL

**前端**

+ Linear 克制玻璃层级
+ Still / Form 滚动节奏
+ Osmo 微交互
+ Pier Gorelli 性能策略
+ WebGL 液态玻璃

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

## None

`,m=Object.assign({"../content/Hello-World.md":d});let a;function b(){if(a)return a;const o=Object.entries(m).map(([e,t])=>{const{metadata:n,body:l}=g(t),r=e.split("/").pop().replace(/\.md$/,""),s=typeof n.slug=="string"?n.slug:r;if(!s||/[/?#]/.test(s))throw new Error(`${r}.md 的 slug 不能包含 /、? 或 #。`);const p=typeof n.title=="string"?n.title:r,i=n.date??n.publishedAt??"1970-01-01T00:00:00Z";if(typeof i!="string"||Number.isNaN(Date.parse(i)))throw new Error(`${r}.md 需要有效的 date 或 publishedAt。`);return{id:s,slug:s,title:p,content:l,excerpt:typeof n.excerpt=="string"?n.excerpt:"",tags:c({...n,content:t}),publishedAt:i,readingMinutes:Math.max(1,Math.ceil(l.length/400)),...typeof n.coverUrl=="string"?{coverUrl:n.coverUrl}:{},demo:n.demo===!0}}).sort((e,t)=>Date.parse(t.publishedAt)-Date.parse(e.publishedAt)||e.slug.localeCompare(t.slug));if(new Set(o.map(e=>e.slug)).size!==o.length)throw new Error("Markdown 文章的 slug 不能重复。");return a=o,o}export{b as getLocalPosts};

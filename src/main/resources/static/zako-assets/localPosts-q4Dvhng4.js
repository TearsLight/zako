import{p,e as g}from"./index-CYIO_V_r.js";const u=`---
title: 从这里开始，让想法慢慢成形。
date: 2026-11-27T08:00:00+08:00
demo: true
tag: "编程","开发"
excerpt: 给自己留一个安静的角落。记录代码背后的思考，也收集日常里那些微小而有趣的瞬间。
---

你好，欢迎来到我的小小宇宙。这是这里的第一篇文章，也是一个新的开始。

互联网很大，信息总是来得很快。我想留下一块自己的地方，把节奏放慢一点：写下正在学习的东西，分享解决问题的过程，也记录偶然遇到的灵感。

## 为什么还要做一个个人网站？

因为有些想法，需要一个能够慢慢生长的空间。它不必追逐热点，也不必每次都给出完美的答案。重要的是，能够诚实地记录一个人思考和创造的过程。

> 保持好奇，允许自己从一个很小的想法开始。

## 这里会记录什么

- **开发**：从一个有趣的交互，到一次值得记下的技术探索。
- **设计**：界面中的留白、节奏，以及那些刚刚好的细节。
- **生活**：一本书、一段旅程，或者平凡日子里的一个发现。

\`\`\`js
// 一切从这里开始。
const life = { curiosity: Infinity };

while (life.curiosity) {
  learn();
  create();
  reflect();
}
\`\`\`

## 慢慢来，也没关系

这个空间还很年轻，很多地方仍在生长。我会一点一点把它填满。希望下次你来的时候，能在这里发现一点新的东西。

谢谢你停下来看看。我们下一篇见。
`,d=Object.assign({"../content/a-small-beginning.md":u});let l;function f(){if(l)return l;const r=Object.entries(d).map(([e,n])=>{const{metadata:t,body:a}=p(n),s=e.split("/").pop().replace(/\.md$/,""),o=typeof t.slug=="string"?t.slug:s;if(!o||/[/?#]/.test(o))throw new Error(`${s}.md 的 slug 不能包含 /、? 或 #。`);const c=typeof t.title=="string"?t.title:s,i=t.date??t.publishedAt??"1970-01-01T00:00:00Z";if(typeof i!="string"||Number.isNaN(Date.parse(i)))throw new Error(`${s}.md 需要有效的 date 或 publishedAt。`);return{id:o,slug:o,title:c,content:a,excerpt:typeof t.excerpt=="string"?t.excerpt:"",tags:g({...t,content:n}),publishedAt:i,readingMinutes:Math.max(1,Math.ceil(a.length/400)),...typeof t.coverUrl=="string"?{coverUrl:t.coverUrl}:{},demo:t.demo===!0}}).sort((e,n)=>Date.parse(n.publishedAt)-Date.parse(e.publishedAt)||e.slug.localeCompare(n.slug));if(new Set(r.map(e=>e.slug)).size!==r.length)throw new Error("Markdown 文章的 slug 不能重复。");return l=r,r}export{f as getLocalPosts};

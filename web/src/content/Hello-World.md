---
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
```java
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

```
> <a href = "https://www.imzako.com/api/Hello">https://www.imzako.com/api/Hello</a>

## Git 仓库
> 此网站公开了 [部分代码](https://git.imzako.com/Cherry/zako)
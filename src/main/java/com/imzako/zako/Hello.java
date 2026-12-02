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

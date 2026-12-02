package com.imzako.zako;

import org.jspecify.annotations.NonNull;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@SpringBootApplication
public class
ZakoApplication {

    // 映射 static 为 classpath
    @Bean
    WebMvcConfigurer createWebMvcConfigurer() {
        return new WebMvcConfigurer() {
            @Override
            public void addResourceHandlers(@NonNull ResourceHandlerRegistry registry) {

                registry.addResourceHandler("/static/**")
                        .addResourceLocations("classpath:/static/");

                // Browser history URLs must load the same entry point as the home page.
                registry.addResourceHandler("/**")
                        .addResourceLocations("classpath:/static/")
                        .resourceChain(false)
                        .addResolver(new SpaResourceResolver());
            }
        };
    }

    public static void main(String[] args) {
        SpringApplication.run(ZakoApplication.class, args);
    }

}

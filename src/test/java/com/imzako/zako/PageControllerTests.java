//package com.imzako.zako;
//
//import org.junit.jupiter.api.Test;
//import org.springframework.test.web.servlet.MockMvc;
//import org.springframework.test.web.servlet.setup.MockMvcBuilders;
//
//import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
//import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
//import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
//
//class PageControllerTests {
//    private final MockMvc mvc = MockMvcBuilders.standaloneSetup(new PageController()).build();
//
//    @Test
//    void frontendPagesSupportDirectVisitsAndRefreshes() throws Exception {
//        for (String path : new String[]{"/about", "/about/", "/blog/a-small-beginning", "/blog/a-small-beginning/"}) {
//            mvc.perform(get(path)).andExpect(status().isOk()).andExpect(forwardedUrl("/index.html"));
//        }
//    }
//
//    @Test
//    void frontendForwardDoesNotCaptureApiOrAssetRequests() throws Exception {
//        mvc.perform(get("/api/posts/missing")).andExpect(status().isNotFound());
//        mvc.perform(get("/fonts/missing.woff2")).andExpect(status().isNotFound());
//    }
//}

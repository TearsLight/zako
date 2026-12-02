package com.imzako.zako;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Keep error responses useful even when the frontend bundle cannot load. */
@Controller
public class SiteErrorController implements ErrorController {

    @RequestMapping("${server.error.path:/error}")
    public ResponseEntity<?> error(HttpServletRequest request) {
        Object attribute = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        int status = attribute instanceof Integer code && code >= 400 && code <= 599 ? code : 500;
        String title = switch (status) {
            case 404 -> "页面走丢了";
            case 403 -> "暂时无法访问这个页面";
            case 405 -> "这个地址不支持当前请求方式";
            default -> status >= 500 ? "页面暂时遇到了一点问题" : "请求暂时无法完成";
        };
        String message = status == 404 ? "这个地址可能已经搬走，或者还没有写下故事。"
                : "请稍后重试，也可以先回到首页继续浏览。";

        String accept = request.getHeader("Accept");
        Object originalUri = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
        String path = originalUri instanceof String uri ? uri : request.getRequestURI();
        String applicationPath = path.substring(Math.min(request.getContextPath().length(), path.length()));
        boolean serviceRequest = applicationPath.matches("/(api|actuator|Cia)(/.*)?");
        if (!serviceRequest && accept != null && accept.contains("text/html")) {
            try {
                String html = new ClassPathResource("error/page.html")
                        .getContentAsString(StandardCharsets.UTF_8)
                        .replace("__STATUS__", Integer.toString(status))
                        .replace("__TITLE__", title)
                        .replace("__MESSAGE__", message);
                return ResponseEntity.status(status).contentType(MediaType.TEXT_HTML)
                        .cacheControl(CacheControl.noStore()).body(html);
            } catch (IOException ignored) {
                // Do not dispatch to /error again if the fallback page itself is unavailable.
            }
        }

        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatusCode.valueOf(status), message);
        problem.setTitle(title);
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .cacheControl(CacheControl.noStore()).body(problem);
    }
}

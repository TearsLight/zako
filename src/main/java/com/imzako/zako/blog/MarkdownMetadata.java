package com.imzako.zako.blog;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.util.Map;
import java.util.regex.Pattern;

record MarkdownMetadata(Map<?, ?> fields, String body) {
    private static final Pattern HEADER = Pattern.compile("\\A\\uFEFF?---[ \\t]*\\r?\\n([\\s\\S]*?)\\r?\\n---[ \\t]*(?:\\r?\\n|$)");
    private static final Pattern SHORT_TAGS = Pattern.compile("(?m)^(tags?):[ \\t]*([\"'][^\\r\\n]*[\"'][ \\t]*[,，][^\\r\\n]*)$");

    static MarkdownMetadata parse(String markdown) {
        var match = HEADER.matcher(markdown);
        if (!match.find()) return new MarkdownMetadata(Map.of(), markdown);
        try {
            LoaderOptions options = new LoaderOptions();
            options.setAllowDuplicateKeys(false);
            options.setMaxAliasesForCollections(50);
            options.setCodePointLimit(1_000_000);
            String yaml = SHORT_TAGS.matcher(match.group(1)).replaceAll(m ->
                    m.group(1) + ": [" + m.group(2).replace('，', ',') + "]");
            Object value = new Yaml(new SafeConstructor(options)).load(yaml);
            if (!(value instanceof Map<?, ?> fields)) throw new IllegalArgumentException();
            return new MarkdownMetadata(fields, markdown.substring(match.end()));
        } catch (RuntimeException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Markdown 页首元数据格式不正确");
        }
    }
}

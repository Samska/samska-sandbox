package io.github.samska.sandbox.security;

import java.io.IOException;
import java.net.URI;
import java.util.regex.Pattern;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Receives Content-Security-Policy violation reports from browsers (SS-141) and logs a short summary.
 * Reports arrive without a session, so the endpoint is public; to stay safe it accepts at most 8 KiB, only a
 * well-formed {@code csp-report} object, is rate limited per address by {@link RateLimitFilter}, and logs only
 * the violated directive, the page path and the blocked origin: never a query string, an address, a user
 * agent or a script sample, because those can hold personal data.
 */
@RestController
public class CspReportController {

    static final int MAX_BYTES = 8 * 1024;
    private static final Logger LOG = LoggerFactory.getLogger("samska.csp");
    private static final Pattern WORD = Pattern.compile("[a-z][a-z-]{0,39}");

    private final JsonMapper mapper;

    public CspReportController(JsonMapper mapper) {
        this.mapper = mapper;
    }

    @PostMapping("/api/csp-report")
    public ResponseEntity<Void> report(HttpServletRequest request) throws IOException {
        if (request.getContentLengthLong() > MAX_BYTES) {
            return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).build();
        }
        var body = request.getInputStream().readNBytes(MAX_BYTES + 1);
        if (body.length > MAX_BYTES) {
            return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE).build();
        }
        JsonNode report;
        try {
            report = mapper.readTree(body).path("csp-report");
        } catch (RuntimeException malformed) {
            return ResponseEntity.badRequest().build();
        }
        if (!report.isObject()) {
            return ResponseEntity.badRequest().build();
        }
        var directive = word(report.path("effective-directive").asString(report.path("violated-directive").asString("")));
        LOG.info("csp-violation directive={} page={} blocked={} disposition={}",
                directive,
                pagePath(report.path("document-uri").asString("")),
                blocked(report.path("blocked-uri").asString("")),
                word(report.path("disposition").asString("")));
        return ResponseEntity.noContent().build();
    }

    /** A directive name such as {@code script-src}; anything else (including a full policy) is reduced to "other". */
    static String word(String value) {
        var first = value.strip().split("\\s+")[0].toLowerCase(java.util.Locale.ROOT);
        return WORD.matcher(first).matches() ? first : "other";
    }

    /** The path of the page, without host, query or fragment. */
    static String pagePath(String uri) {
        try {
            var path = URI.create(uri).getPath();
            return path == null || path.isEmpty() ? "/" : bounded(path);
        } catch (IllegalArgumentException invalid) {
            return "invalid";
        }
    }

    /** A blocked origin ({@code https://cdn.example}) or a keyword such as {@code inline}, never a full address. */
    static String blocked(String uri) {
        if (WORD.matcher(uri).matches()) {
            return uri;
        }
        try {
            var parsed = URI.create(uri);
            if (parsed.getScheme() != null && parsed.getHost() != null) {
                var port = parsed.getPort() == -1 ? "" : ":" + parsed.getPort();
                return bounded(parsed.getScheme() + "://" + parsed.getHost() + port);
            }
        } catch (IllegalArgumentException invalid) {
            // fall through
        }
        return "other";
    }

    private static String bounded(String value) {
        var clean = value.replaceAll("[^A-Za-z0-9._~:/%-]", "?");
        return clean.length() <= 100 ? clean : clean.substring(0, 100);
    }
}

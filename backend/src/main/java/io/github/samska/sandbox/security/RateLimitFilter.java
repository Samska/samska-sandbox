package io.github.samska.sandbox.security;

import java.io.IOException;
import java.time.Clock;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Limits requests per client address: sign-in is strict, browser CSP reports are limited to 30 a minute,
 * the rest of the API is generous.
 * The address is the one the servlet container reports; behind a trusted proxy the {@code prod} profile makes
 * that the forwarded client address. Repeated failed sign-ins from one address also earn a growing wait
 * ({@link SignInPenalty}). There is deliberately no per-account lockout, so nobody can lock a victim out.
 * The limiters are per process and in memory.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class RateLimitFilter extends OncePerRequestFilter {

    /**
     * Set on the request when the password was right and only the second-step code is missing, so the 401 that
     * asks for the code is not counted as a failed guess.
     */
    public static final String PASSWORD_ACCEPTED = "samska.sign-in.password-accepted";

    private final boolean enabled;
    private final RateLimiter general;
    private final RateLimiter auth;
    private final RateLimiter reports;
    private final SignInPenalty penalty;

    public RateLimitFilter(
            Clock clock,
            @Value("${samska.ratelimit.enabled:true}") boolean enabled,
            @Value("${samska.ratelimit.requests-per-minute:600}") int requestsPerMinute,
            @Value("${samska.ratelimit.auth-per-minute:10}") int authPerMinute) {
        this.enabled = enabled;
        this.general = new RateLimiter(requestsPerMinute, clock);
        this.auth = new RateLimiter(authPerMinute, clock);
        this.reports = new RateLimiter(30, clock);
        this.penalty = new SignInPenalty(clock);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !enabled || !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var client = request.getRemoteAddr();
        var credentials = isCredentialRequest(request);
        if (credentials) {
            var waiting = penalty.check(client);
            if (!waiting.allowed()) {
                refuse(response, waiting.retryAfterSeconds(), "sign-in-wait");
                return;
            }
        }
        var reporting = "/api/csp-report".equals(request.getRequestURI());
        var decision = credentials ? auth.hit(client) : reporting ? reports.hit(client) : general.hit(client);
        if (!decision.allowed()) {
            refuse(response, decision.retryAfterSeconds(), "rate-limited");
            return;
        }
        chain.doFilter(request, response);
        if (credentials) {
            // 401: wrong email or password. 422: wrong second-step code. Anything else is not a failed guess.
            var status = response.getStatus();
            if (status == 200) {
                penalty.recordSuccess(client);
            } else if (status == 422 || status == 401 && request.getAttribute(PASSWORD_ACCEPTED) == null) {
                penalty.recordFailure(client);
            }
        }
    }

    private static void refuse(HttpServletResponse response, long retryAfterSeconds, String code) throws IOException {
        response.setStatus(429);
        response.setHeader("Retry-After", Long.toString(retryAfterSeconds));
        response.setContentType("application/json");
        response.getWriter().write("{\"code\":\"" + code + "\"}");
    }

    private static boolean isCredentialRequest(HttpServletRequest request) {
        var path = request.getRequestURI();
        return "POST".equals(request.getMethod()) && path.equals("/api/auth/login");
    }
}

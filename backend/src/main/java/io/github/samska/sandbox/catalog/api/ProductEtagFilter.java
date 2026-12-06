package io.github.samska.sandbox.catalog.api;

import java.util.regex.Pattern;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.stereotype.Component;
import org.springframework.web.filter.ShallowEtagHeaderFilter;

/**
 * HTTP caching for Product reads (SS-162): the list and a single Product get a weak {@code ETag} computed from the
 * response body, and a repeat request that sends {@code If-None-Match} with the same tag gets {@code 304 Not Modified}
 * with no body. {@code Cache-Control: no-cache} makes the browser ask every time, so a changed price, stock or edit is
 * never served stale; only the transfer is saved. Nothing else is touched: carts, Orders, accounts and the Admin
 * endpoints keep Spring Security's {@code no-store}, and image bytes keep their own immutable caching.
 */
@Component
public class ProductEtagFilter extends ShallowEtagHeaderFilter {

    private static final Pattern PRODUCT_READ = Pattern.compile(
            "^/api/products(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})?$");

    public ProductEtagFilter() {
        setWriteWeakETag(true);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !"GET".equals(request.getMethod()) || !PRODUCT_READ.matcher(request.getRequestURI()).matches();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, java.io.IOException {
        // Set before the chain so Spring Security leaves it alone instead of adding no-store, which would also
        // stop the ETag from being written.
        response.setHeader("Cache-Control", "no-cache");
        super.doFilterInternal(request, response, chain);
    }
}

package io.github.samska.sandbox.support;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.server.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import io.github.samska.sandbox.SamskaSandboxApplication;
import io.github.samska.sandbox.account.Role;
import io.github.samska.sandbox.account.application.AccountService;

/** Starts the real application on PostgreSQL with sign-in enforced, and offers cookie-aware clients. */
public final class EnforcedApplication implements AutoCloseable {

    public static final String ADMIN_EMAIL = "admin@samska.test";
    public static final String CUSTOMER_PASSWORD = "correct-horse";
    public static final String ADMIN_PASSWORD = "synthetic-admin-pass";
    /** A synthetic 32-byte key (base64) so two-step sign-in can be exercised; it protects nothing real. */
    public static final String TWO_STEP_KEY = "c3ludGhldGljLXR3by1zdGVwLWtleS0zMi1ieXRlcyE=";

    private final ConfigurableApplicationContext context;
    private final URI base;

    private EnforcedApplication(ConfigurableApplicationContext context) {
        this.context = context;
        this.base = URI.create("http://127.0.0.1:"
                + ((ServletWebServerApplicationContext) context).getWebServer().getPort());
    }

    public static EnforcedApplication start(String... extraArguments) {
        return startWith(new Class<?>[0], extraArguments);
    }

    /** Starts the application with extra configuration classes, for example a test span collector (SS-158). */
    public static EnforcedApplication startWith(Class<?>[] extraSources, String... extraArguments) {
        var container = PostgresTestDatabase.container();
        var arguments = new ArrayList<>(List.of(
                "--server.port=0",
                "--spring.datasource.url=" + container.getJdbcUrl(),
                "--spring.datasource.username=" + container.getUsername(),
                "--spring.datasource.password=" + container.getPassword(),
                "--spring.main.banner-mode=off",
                "--samska.security.enforced=true",
                "--samska.admin.email=" + ADMIN_EMAIL,
                "--samska.admin.password=" + ADMIN_PASSWORD,
                "--samska.security.two-step-key=" + TWO_STEP_KEY));
        arguments.addAll(Arrays.asList(extraArguments));
        var sources = new ArrayList<Class<?>>(List.of(SamskaSandboxApplication.class));
        sources.addAll(Arrays.asList(extraSources));
        var context = new SpringApplicationBuilder(sources.toArray(Class<?>[]::new))
                .web(WebApplicationType.SERVLET)
                .run(arguments.toArray(String[]::new));
        var app = new EnforcedApplication(context);
        var jdbc = context.getBean(JdbcTemplate.class);
        jdbc.execute("TRUNCATE TABLE order_items, order_status_events, orders");
        jdbc.execute("TRUNCATE TABLE cart_items, cart CASCADE");
        jdbc.execute("TRUNCATE TABLE product_media, products CASCADE");
        jdbc.execute("TRUNCATE TABLE account_recovery_codes, account_two_step");
        jdbc.execute("DELETE FROM accounts WHERE email <> '" + ADMIN_EMAIL + "'");
        return app;
    }

    public ConfigurableApplicationContext context() {
        return context;
    }

    public Client client() {
        return new Client(base, new CookieManager(null, CookiePolicy.ACCEPT_ALL));
    }

    /** The same browser (cookie jar) talking to this application, as after the server restarted. */
    public Client continueSession(Client previous) {
        return new Client(base, previous.cookies);
    }

    /**
     * A signed-in customer. The application has no sign-up, so the account is created through the service
     * (as an administrator would provision it) and the client then signs in through the real endpoint.
     */
    public Client customer(String email) throws Exception {
        context.getBean(AccountService.class).register(email, "Synthetic", CUSTOMER_PASSWORD, Role.CUSTOMER);
        var client = client();
        var reply = client.post("/api/auth/login",
                "{\"email\":\"" + email + "\",\"password\":\"" + CUSTOMER_PASSWORD + "\"}");
        if (reply.status() != 200) {
            throw new IllegalStateException("Customer sign-in failed: " + reply.status());
        }
        return client;
    }

    @Override
    public void close() {
        context.close();
    }

    public record Reply(int status, String body, HttpResponse<String> raw) {
    }

    /** One browser: its own cookie jar, echoing the XSRF cookie like the single-page application. */
    public static final class Client {

        private final URI base;
        private final CookieManager cookies;
        private final HttpClient http;

        private Client(URI base, CookieManager cookies) {
            this.base = base;
            this.cookies = cookies;
            this.http = HttpClient.newBuilder().cookieHandler(cookies).connectTimeout(Duration.ofSeconds(5)).build();
        }

        public Reply get(String path) throws Exception {
            return send("GET", path, null, true);
        }

        /** A GET that sends {@code If-None-Match}, as a browser revalidating a cached response does. */
        public Reply getIfNoneMatch(String path, String etag) throws Exception {
            var builder = HttpRequest.newBuilder(base.resolve(path)).timeout(Duration.ofSeconds(10))
                    .header("If-None-Match", etag).GET();
            var response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), response.body(), response);
        }

        public Reply post(String path, String json) throws Exception {
            return send("POST", path, json, true);
        }

        public Reply put(String path, String json) throws Exception {
            return send("PUT", path, json, true);
        }

        public Reply delete(String path) throws Exception {
            return send("DELETE", path, null, true);
        }

        /** A POST with a raw body (for example a CSV file) and the session and XSRF cookies of this client. */
        public Reply postRaw(String path, byte[] body, String contentType) throws Exception {
            if (cookie("XSRF-TOKEN") == null) {
                raw("GET", "/api/auth/me", null, false);
            }
            var builder = HttpRequest.newBuilder(base.resolve(path)).timeout(Duration.ofSeconds(10))
                    .header("Content-Type", contentType);
            var token = cookie("XSRF-TOKEN");
            if (token != null) {
                builder.header("X-XSRF-TOKEN", token);
            }
            builder.POST(HttpRequest.BodyPublishers.ofByteArray(body));
            var response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), response.body(), response);
        }

        public Reply send(String method, String path, String json) throws Exception {
            return send(method, path, json, true);
        }

        /** A state-changing request without the XSRF header, as a forged cross-site request would be. */
        public Reply postWithoutCsrf(String path, String json) throws Exception {
            return send("POST", path, json, false);
        }

        public String cookie(String name) {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(cookie -> cookie.getName().equals(name)).map(java.net.HttpCookie::getValue)
                    .findFirst().orElse(null);
        }

        private Reply send(String method, String path, String json, boolean withCsrf) throws Exception {
            if (cookie("XSRF-TOKEN") == null && !path.equals("/actuator/health")) {
                // Every response carries the cookie; one harmless read primes the jar.
                raw("GET", "/api/auth/me", null, false);
            }
            return raw(method, path, json, withCsrf);
        }

        private Reply raw(String method, String path, String json, boolean withCsrf) throws Exception {
            var builder = HttpRequest.newBuilder(base.resolve(path)).timeout(Duration.ofSeconds(10));
            if (json != null) {
                builder.header("Content-Type", "application/json");
            }
            var token = cookie("XSRF-TOKEN");
            if (withCsrf && token != null) {
                builder.header("X-XSRF-TOKEN", token);
            }
            builder.method(method, json == null
                    ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json));
            var response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), response.body(), response);
        }
    }
}

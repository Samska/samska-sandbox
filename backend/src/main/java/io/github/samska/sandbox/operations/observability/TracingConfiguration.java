package io.github.samska.sandbox.operations.observability;

import io.micrometer.observation.ObservationPredicate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.observation.ServerRequestObservationContext;

/**
 * Keeps traces about the application's own work (SS-158). Requests that are not under {@code /api/}, such as the
 * health probe that Railway calls every few seconds, get no span, so they neither cost sampling budget nor bury the
 * real requests in the viewer.
 */
@Configuration(proxyBeanMethods = false)
class TracingConfiguration {

    @Bean
    ObservationPredicate onlyApiRequests() {
        return (name, context) -> {
            if (context instanceof ServerRequestObservationContext server) {
                return server.getCarrier().getRequestURI().startsWith("/api/");
            }
            return true;
        };
    }
}

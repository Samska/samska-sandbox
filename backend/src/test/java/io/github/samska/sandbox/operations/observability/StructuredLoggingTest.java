package io.github.samska.sandbox.operations.observability;

import java.io.IOException;
import java.util.Properties;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.logging.LoggingSystem;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(OutputCaptureExtension.class)
class StructuredLoggingTest {

    @Configuration
    static class Empty {
    }

    // The logging system is global to the test JVM: other tests have already configured it with the text format and
    // Spring Boot would not apply the structured format on top. Reset it before and after so this test is order-independent.
    @BeforeEach
    @AfterEach
    void resetLoggingSystem() {
        LoggingSystem.get(getClass().getClassLoader()).cleanUp();
    }

    @Test
    void productionProfileLogsJson() throws IOException {
        var props = new Properties();
        try (var in = new ClassPathResource("application-prod.properties").getInputStream()) {
            props.load(in);
        }
        assertThat(props.getProperty("logging.structured.format.console")).isEqualTo("logstash");
    }

    @Test
    void structuredFormatWritesOneJsonObjectWithRequestId(CapturedOutput output) {
        try (var earlier = new SpringApplicationBuilder(Empty.class).web(WebApplicationType.NONE)
                .properties("spring.main.banner-mode=off").run()) {
            assertThat(earlier).isNotNull();
        }
        resetLoggingSystem();
        try (var ctx = new SpringApplicationBuilder(Empty.class).web(WebApplicationType.NONE)
                .properties("logging.structured.format.console=logstash", "spring.main.banner-mode=off").run()) {
            Logger log = LoggerFactory.getLogger("samska.request");
            MDC.put("requestId", "abc12345-test");
            try {
                log.info("request method=GET path=/api/products status=200 durationMs=3");
            } finally {
                MDC.remove("requestId");
            }
        }
        var line = output.getOut().lines().filter(l -> l.contains("durationMs=3")).findFirst().orElseThrow();
        assertThat(line).startsWith("{");
        assertThat((String) JsonPath.read(line, "$.requestId")).isEqualTo("abc12345-test");
        assertThat((String) JsonPath.read(line, "$.level")).isEqualTo("INFO");
        assertThat((String) JsonPath.read(line, "$.logger_name")).isEqualTo("samska.request");
        assertThat((String) JsonPath.read(line, "$.message")).contains("path=/api/products");
        assertThat((String) JsonPath.read(line, "$.@timestamp")).isNotBlank();
    }
}

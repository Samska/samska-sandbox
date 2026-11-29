package io.github.samska.sandbox.discount.storage;

import javax.sql.DataSource;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.discount.application.DiscountStore;

@Configuration(proxyBeanMethods = false)
@Profile("!no-database")
public class DiscountPersistenceConfiguration {

    @Bean
    DiscountStore discountStore(DataSource dataSource, AuditLog audit) {
        return new JdbcDiscountStore(JdbcClient.create(dataSource), audit);
    }
}

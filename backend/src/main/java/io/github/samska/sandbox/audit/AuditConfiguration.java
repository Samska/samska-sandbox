package io.github.samska.sandbox.audit;

import javax.sql.DataSource;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.samska.sandbox.account.CurrentAccount;

@Configuration(proxyBeanMethods = false)
public class AuditConfiguration {

    @Bean
    @Profile("!no-database")
    AuditLog auditLog(DataSource dataSource, CurrentAccount currentAccount) {
        return new JdbcAuditLog(JdbcClient.create(dataSource), currentAccount);
    }

    @Bean
    @Profile("no-database")
    AuditLog inMemoryAuditLog() {
        return new InMemoryAuditLog();
    }
}

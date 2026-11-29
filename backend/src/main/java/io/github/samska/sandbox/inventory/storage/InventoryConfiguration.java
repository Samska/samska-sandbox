package io.github.samska.sandbox.inventory.storage;

import javax.sql.DataSource;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.inventory.application.Inventory;

@Configuration(proxyBeanMethods = false)
public class InventoryConfiguration {

    @Bean
    @Profile("!no-database")
    Inventory inventory(DataSource dataSource, CurrentAccount currentAccount, AuditLog audit) {
        return new JdbcInventory(JdbcClient.create(dataSource), currentAccount, audit);
    }

    @Bean
    @Profile("no-database")
    Inventory inMemoryInventory() {
        return new InMemoryInventory();
    }
}

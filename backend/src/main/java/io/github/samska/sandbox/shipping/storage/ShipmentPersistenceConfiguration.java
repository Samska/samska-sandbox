package io.github.samska.sandbox.shipping.storage;

import javax.sql.DataSource;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;

import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.inventory.application.Inventory;
import io.github.samska.sandbox.shipping.application.ShipmentStore;

@Configuration(proxyBeanMethods = false)
@Profile("!no-database")
public class ShipmentPersistenceConfiguration {

    @Bean
    ShipmentStore shipmentStore(
            DataSource dataSource, CurrentAccount currentAccount, Inventory inventory, AuditLog audit) {
        return new JdbcShipmentStore(JdbcClient.create(dataSource), currentAccount, inventory, audit);
    }
}

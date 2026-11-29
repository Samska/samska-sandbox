package io.github.samska.sandbox.atomic;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration(proxyBeanMethods = false)
public class AtomicConfiguration {

    @Bean
    @Profile("!no-database")
    Atomically transactional(PlatformTransactionManager transactionManager) {
        var template = new TransactionTemplate(transactionManager);
        return new Atomically() {
            @Override
            public <T> T run(java.util.function.Supplier<T> work) {
                return template.execute(status -> work.get());
            }
        };
    }

    @Bean
    @Profile("no-database")
    Atomically unguarded() {
        return new Atomically() {
            @Override
            public <T> T run(java.util.function.Supplier<T> work) {
                return work.get();
            }
        };
    }
}

package io.github.samska.sandbox.account.security;

import java.io.Serializable;
import java.util.UUID;

import org.springframework.security.core.AuthenticatedPrincipal;

import io.github.samska.sandbox.account.Role;

/**
 * The signed-in account. Serializable because sessions are stored in PostgreSQL (SS-111), and an
 * {@link AuthenticatedPrincipal} so the stored session is indexed by the short account id instead of the
 * record's long text form, which would not fit the principal column.
 */
public record AccountPrincipal(UUID id, String email, String displayName, Role role)
        implements Serializable, AuthenticatedPrincipal {

    private static final long serialVersionUID = 1L;

    @Override
    public String getName() {
        return id.toString();
    }
}

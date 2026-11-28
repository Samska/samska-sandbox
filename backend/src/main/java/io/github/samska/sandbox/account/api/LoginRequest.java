package io.github.samska.sandbox.account.api;

/** {@code code} or {@code recoveryCode} is the second step, needed only when the account turned it on. */
public record LoginRequest(String email, String password, String code, String recoveryCode) {
}

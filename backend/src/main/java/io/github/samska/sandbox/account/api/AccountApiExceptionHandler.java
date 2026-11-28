package io.github.samska.sandbox.account.api;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.transaction.TransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import io.github.samska.sandbox.account.application.EmailAlreadyRegisteredException;
import io.github.samska.sandbox.account.application.InvalidAccountException;
import io.github.samska.sandbox.account.application.InvalidCredentialsException;
import io.github.samska.sandbox.account.application.InvalidTwoStepCodeException;
import io.github.samska.sandbox.account.application.TwoStepLockedException;
import io.github.samska.sandbox.account.application.TwoStepRequiredException;
import io.github.samska.sandbox.account.application.TwoStepUnavailableException;
import io.github.samska.sandbox.security.RateLimitFilter;

@RestControllerAdvice(assignableTypes = {AuthController.class, TwoStepController.class})
public class AccountApiExceptionHandler {

    @ExceptionHandler(InvalidAccountException.class)
    public ResponseEntity<AccountErrorResponse> handleInvalid(InvalidAccountException exception) {
        return ResponseEntity.badRequest().body(new AccountErrorResponse("invalid-account", exception.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Void> handleUnreadable() {
        return ResponseEntity.badRequest().build();
    }

    @ExceptionHandler(EmailAlreadyRegisteredException.class)
    public ResponseEntity<AccountErrorResponse> handleDuplicate(EmailAlreadyRegisteredException exception) {
        return ResponseEntity.status(409)
                .body(new AccountErrorResponse("email-already-registered", exception.getMessage()));
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<AccountErrorResponse> handleCredentials(InvalidCredentialsException exception) {
        return ResponseEntity.status(401)
                .body(new AccountErrorResponse("invalid-credentials", exception.getMessage()));
    }

    @ExceptionHandler(TwoStepRequiredException.class)
    public ResponseEntity<AccountErrorResponse> handleTwoStepRequired(
            TwoStepRequiredException exception, HttpServletRequest request) {
        request.setAttribute(RateLimitFilter.PASSWORD_ACCEPTED, Boolean.TRUE);
        return ResponseEntity.status(401).body(new AccountErrorResponse("two-step-required", exception.getMessage()));
    }

    @ExceptionHandler(InvalidTwoStepCodeException.class)
    public ResponseEntity<AccountErrorResponse> handleInvalidCode(InvalidTwoStepCodeException exception) {
        return ResponseEntity.status(422).body(new AccountErrorResponse("invalid-code", exception.getMessage()));
    }

    @ExceptionHandler(TwoStepLockedException.class)
    public ResponseEntity<AccountErrorResponse> handleLocked(TwoStepLockedException exception) {
        return ResponseEntity.status(429)
                .header("Retry-After", Long.toString(exception.retryAfterSeconds()))
                .body(new AccountErrorResponse("two-step-locked", exception.getMessage()));
    }

    @ExceptionHandler(TwoStepUnavailableException.class)
    public ResponseEntity<AccountErrorResponse> handleUnavailableTwoStep(TwoStepUnavailableException exception) {
        return ResponseEntity.status(409)
                .body(new AccountErrorResponse("two-step-unavailable", exception.getMessage()));
    }

    @ExceptionHandler({DataAccessResourceFailureException.class, TransactionException.class})
    public ResponseEntity<AccountErrorResponse> handleUnavailable() {
        return ResponseEntity.status(503).body(new AccountErrorResponse("account-store-unavailable", null));
    }
}

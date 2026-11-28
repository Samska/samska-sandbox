package io.github.samska.sandbox.account.api;

import java.time.Instant;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.samska.sandbox.account.Account;
import io.github.samska.sandbox.account.CurrentAccount;
import io.github.samska.sandbox.account.application.AccountService;
import io.github.samska.sandbox.account.application.TwoStepService;

/** The administrator's Security screen. {@code /api/admin/**} already requires the ADMIN role. */
@RestController
@RequestMapping("/api/admin/two-step")
public class TwoStepController {

    public record StatusResponse(boolean available, boolean enabled, Instant enabledAt, int recoveryCodesLeft) {
    }

    public record SetupResponse(String secret, String otpauthUri, String setupToken) {
    }

    public record EnableRequest(String setupToken, String code) {
    }

    public record CodeRequest(String code) {
    }

    public record RecoveryCodesResponse(List<String> recoveryCodes) {
    }

    private final TwoStepService twoStep;
    private final AccountService accounts;
    private final CurrentAccount current;

    public TwoStepController(TwoStepService twoStep, AccountService accounts, CurrentAccount current) {
        this.twoStep = twoStep;
        this.accounts = accounts;
        this.current = current;
    }

    @GetMapping
    public StatusResponse status() {
        var status = twoStep.status(current.id());
        return new StatusResponse(status.available(), status.enabled(), status.enabledAt(), status.recoveryCodesLeft());
    }

    @PostMapping("/setup")
    public SetupResponse setup() {
        var setup = twoStep.beginSetup(account());
        return new SetupResponse(setup.secret(), setup.otpauthUri(), setup.setupToken());
    }

    @PostMapping("/enable")
    public RecoveryCodesResponse enable(@RequestBody EnableRequest body) {
        return new RecoveryCodesResponse(twoStep.enable(account(), body.setupToken(), body.code()));
    }

    @PostMapping("/recovery-codes")
    public RecoveryCodesResponse recoveryCodes(@RequestBody CodeRequest body) {
        return new RecoveryCodesResponse(twoStep.regenerateRecoveryCodes(account(), body.code()));
    }

    @PostMapping("/disable")
    public StatusResponse disable(@RequestBody CodeRequest body) {
        twoStep.disable(account(), body.code());
        return status();
    }

    private Account account() {
        return accounts.find(current.id()).orElseThrow();
    }
}

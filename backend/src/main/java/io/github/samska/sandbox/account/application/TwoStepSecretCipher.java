package io.github.samska.sandbox.account.application;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Encrypts authenticator secrets with AES-256-GCM. The key comes from configuration and is never stored in
 * the database, so a database copy alone does not reveal the secrets. The same cipher seals the short-lived
 * setup token, which lets setup stay stateless.
 */
public final class TwoStepSecretCipher {

    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SecretKeySpec key;

    public TwoStepSecretCipher(byte[] keyBytes) {
        if (keyBytes.length != 32) {
            throw new IllegalArgumentException("The two-step key must be 32 bytes (base64 of 32 random bytes)");
        }
        this.key = new SecretKeySpec(keyBytes, "AES");
    }

    public String seal(byte[] plain, byte[] context) {
        try {
            var iv = new byte[IV_BYTES];
            RANDOM.nextBytes(iv);
            var cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(context);
            var encrypted = cipher.doFinal(plain);
            return Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(ByteBuffer.allocate(iv.length + encrypted.length).put(iv).put(encrypted).array());
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Could not encrypt", exception);
        }
    }

    /** Opens a sealed value; throws {@link IllegalArgumentException} when it was altered or has another context. */
    public byte[] open(String sealed, byte[] context) {
        try {
            var data = Base64.getUrlDecoder().decode(sealed);
            if (data.length <= IV_BYTES) {
                throw new IllegalArgumentException("Sealed value is too short");
            }
            var cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, data, 0, IV_BYTES));
            cipher.updateAAD(context);
            return cipher.doFinal(data, IV_BYTES, data.length - IV_BYTES);
        } catch (GeneralSecurityException exception) {
            throw new IllegalArgumentException("Sealed value is not valid", exception);
        }
    }
}

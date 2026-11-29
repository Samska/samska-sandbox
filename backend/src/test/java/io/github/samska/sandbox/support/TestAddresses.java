package io.github.samska.sandbox.support;

/** A synthetic address for tests that place Orders; it is not a real person or place. */
public final class TestAddresses {

    /** The {@code address} member of an Order request, without surrounding braces or commas. */
    public static final String ADDRESS_MEMBER = "\"address\":{\"fullName\":\"Test Buyer\",\"line\":\"1 Example Street\","
            + "\"city\":\"Exampleville\",\"postalCode\":\"12345\",\"country\":\"Testland\"}";

    private TestAddresses() {
    }
}

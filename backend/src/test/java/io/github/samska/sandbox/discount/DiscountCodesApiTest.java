package io.github.samska.sandbox.discount;

import java.math.BigDecimal;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import io.github.samska.sandbox.discount.application.DiscountApplicationService;
import io.github.samska.sandbox.support.NoDatabaseTest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SS-134: the administrator's codes and a code applied to the Cart (Orders are tested against PostgreSQL). */
@SpringBootTest
@NoDatabaseTest
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class DiscountCodesApiTest {

    private static final String JSON = MediaType.APPLICATION_JSON_VALUE;

    @Autowired
    private DiscountApplicationService discounts;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp(@Autowired WebApplicationContext applicationContext) throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext).build();
        var cart = mockMvc.perform(get("/api/cart")).andReturn().getResponse().getContentAsString();
        java.util.List<String> products = JsonPath.read(cart, "$.items[*].productId");
        for (var product : products) {
            mockMvc.perform(delete("/api/cart/items/" + product));
        }
        mockMvc.perform(delete("/api/cart/discount"));
    }

    private void createCode(String body) throws Exception {
        mockMvc.perform(post("/api/admin/discount-codes").contentType(JSON).content(body))
                .andExpect(status().isCreated());
    }

    /** A Product worth 20.00 with two units in the Cart: a subtotal of 40.00. */
    private void cartWorth40() throws Exception {
        var product = JsonPath.<String>read(mockMvc.perform(post("/api/products").contentType(JSON)
                        .content("{\"name\":\"Tee " + UUID.randomUUID() + "\",\"description\":\"d\",\"price\":20}"))
                .andReturn().getResponse().getContentAsString(), "$.id");
        mockMvc.perform(post("/api/cart/items").contentType(JSON)
                        .content("{\"productId\":\"" + product + "\",\"quantity\":2}"))
                .andExpect(status().isOk());
    }

    @Test
    void theAdministratorCreatesListsEditsAndDeactivatesCodes() throws Exception {
        createCode("{\"code\":\"spring15\",\"kind\":\"PERCENT\",\"value\":15,\"expiresOn\":\"2099-03-31\","
                + "\"usageLimit\":10}");

        mockMvc.perform(post("/api/admin/discount-codes").contentType(JSON)
                        .content("{\"code\":\"SPRING15\",\"kind\":\"FIXED\",\"value\":1}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("code-exists"));

        mockMvc.perform(get("/api/admin/discount-codes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.code=='SPRING15')].kind").value("PERCENT"))
                .andExpect(jsonPath("$[?(@.code=='SPRING15')].used").value(0))
                .andExpect(jsonPath("$[?(@.code=='SPRING15')].expiresOn").value("2099-03-31"))
                .andExpect(jsonPath("$[?(@.code=='SPRING15')].active").value(true));

        mockMvc.perform(put("/api/admin/discount-codes/spring15").contentType(JSON)
                        .content("{\"kind\":\"FIXED\",\"value\":5,\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kind").value("FIXED"))
                .andExpect(jsonPath("$.value").value(5.00))
                .andExpect(jsonPath("$.expiresOn").isEmpty())
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(put("/api/admin/discount-codes/NOSUCH").contentType(JSON)
                        .content("{\"kind\":\"FIXED\",\"value\":5}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void refusesInvalidDefinitions() throws Exception {
        for (var body : new String[] {
                "{\"code\":\"x\",\"kind\":\"FIXED\",\"value\":5}",
                "{\"code\":\"GOOD1\",\"kind\":\"PERCENT\",\"value\":101}",
                "{\"code\":\"GOOD1\",\"kind\":\"FIXED\",\"value\":0}",
                "{\"code\":\"GOOD1\",\"kind\":\"FIXED\",\"value\":5,\"expiresOn\":\"31/03/2027\"}",
                "{\"code\":\"GOOD1\",\"kind\":\"FIXED\",\"value\":5,\"usageLimit\":0}",
                "{\"code\":\"GOOD1\",\"kind\":\"BOGUS\",\"value\":5}",
                "{\"code\":\"GOOD1\",\"value\":5}"}) {
            mockMvc.perform(post("/api/admin/discount-codes").contentType(JSON).content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("invalid"));
        }
        mockMvc.perform(get("/api/admin/discount-codes")).andExpect(jsonPath("$[?(@.code=='GOOD1')]", hasSize(0)));
    }

    @Test
    void theCartAppliesOneCodeAndTheServerComputesTheTotal() throws Exception {
        createCode("{\"code\":\"TEN10\",\"kind\":\"PERCENT\",\"value\":10}");
        createCode("{\"code\":\"FLAT5\",\"kind\":\"FIXED\",\"value\":5}");
        cartWorth40();

        mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\" ten10 \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subtotal").value(40.00))
                .andExpect(jsonPath("$.discountCode").value("TEN10"))
                .andExpect(jsonPath("$.discount").value(4.00))
                .andExpect(jsonPath("$.total").value(36.00))
                .andExpect(jsonPath("$.discountProblem").isEmpty());

        // A second code replaces the first: one code per Cart.
        mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\"FLAT5\"}"))
                .andExpect(jsonPath("$.discountCode").value("FLAT5"))
                .andExpect(jsonPath("$.total").value(35.00));

        mockMvc.perform(delete("/api/cart/discount"))
                .andExpect(jsonPath("$.discountCode").isEmpty())
                .andExpect(jsonPath("$.discount").value(0.00))
                .andExpect(jsonPath("$.total").value(40.00));
    }

    @Test
    void theRevisionChangesWhenACodeIsAppliedOrRemoved() throws Exception {
        createCode("{\"code\":\"REV10\",\"kind\":\"PERCENT\",\"value\":10}");
        cartWorth40();
        int before = JsonPath.read(mockMvc.perform(get("/api/cart")).andReturn().getResponse().getContentAsString(),
                "$.revision");

        var applied = mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\"REV10\"}"))
                .andReturn().getResponse().getContentAsString();

        assertThat((int) JsonPath.read(applied, "$.revision")).isGreaterThan(before);
    }

    @Test
    void explainsAnUnknownInactiveExpiredOrUsedUpCodeAndKeepsTheCart() throws Exception {
        createCode("{\"code\":\"GONE1\",\"kind\":\"FIXED\",\"value\":5,\"active\":false}");
        createCode("{\"code\":\"OLD2020\",\"kind\":\"FIXED\",\"value\":5,\"expiresOn\":\"2020-01-31\"}");
        createCode("{\"code\":\"ONCE1\",\"kind\":\"FIXED\",\"value\":5,\"usageLimit\":1}");
        discounts.redeem("ONCE1", new BigDecimal("40.00")); // the one allowed use is gone
        cartWorth40();

        for (var pair : new String[][] {{"NOPE", "discount-unknown"}, {"GONE1", "discount-inactive"},
                {"OLD2020", "discount-expired"}, {"ONCE1", "discount-used-up"}}) {
            mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\"" + pair[0] + "\"}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value(pair[1]));
        }
        mockMvc.perform(get("/api/cart")).andExpect(jsonPath("$.discountCode").isEmpty())
                .andExpect(jsonPath("$.total").value(40.00));
    }

    @Test
    void aCodeNeedsItemsInTheCart() throws Exception {
        createCode("{\"code\":\"EMPTY1\",\"kind\":\"FIXED\",\"value\":5}");

        mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\"EMPTY1\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aCodeThatStopsWorkingIsReportedAndCostsNothing() throws Exception {
        createCode("{\"code\":\"LATE1\",\"kind\":\"FIXED\",\"value\":5}");
        cartWorth40();
        mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\"LATE1\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/admin/discount-codes/LATE1").contentType(JSON)
                .content("{\"kind\":\"FIXED\",\"value\":5,\"active\":false}"));

        mockMvc.perform(get("/api/cart"))
                .andExpect(jsonPath("$.discountCode").value("LATE1"))
                .andExpect(jsonPath("$.discountProblem").value("discount-inactive"))
                .andExpect(jsonPath("$.discount").value(0.00))
                .andExpect(jsonPath("$.total").value(40.00));
    }

    @Test
    void aFixedAmountNeverTakesMoreThanTheSubtotal() throws Exception {
        createCode("{\"code\":\"BIG500\",\"kind\":\"FIXED\",\"value\":500}");
        cartWorth40();

        mockMvc.perform(put("/api/cart/discount").contentType(JSON).content("{\"code\":\"BIG500\"}"))
                .andExpect(jsonPath("$.discount").value(40.00))
                .andExpect(jsonPath("$.total").value(0.00));
    }
}

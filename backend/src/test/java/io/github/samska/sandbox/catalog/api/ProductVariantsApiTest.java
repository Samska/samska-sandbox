package io.github.samska.sandbox.catalog.api;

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

import io.github.samska.sandbox.support.NoDatabaseTest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SS-135: Products with variants (size and colour), their own stock and price difference, and the Cart. */
@SpringBootTest
@NoDatabaseTest
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class ProductVariantsApiTest {

    private static final String JSON = MediaType.APPLICATION_JSON_VALUE;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp(@Autowired WebApplicationContext applicationContext) throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext).build();
        // The Cart is shared by the tests of this class: start each one with it empty.
        var cart = mockMvc.perform(get("/api/cart")).andReturn().getResponse().getContentAsString();
        java.util.List<String> products = JsonPath.read(cart, "$.items[*].productId");
        java.util.List<String> variants = JsonPath.read(cart, "$.items[*].variantId");
        for (int index = 0; index < products.size(); index++) {
            mockMvc.perform(delete("/api/cart/items/" + products.get(index)
                    + (variants.get(index) == null ? "" : "?variantId=" + variants.get(index))));
        }
    }

    private String createWithVariants() throws Exception {
        var reply = mockMvc.perform(post("/api/products").contentType(JSON).content("""
                        {"name":"Tee %s","description":"Synthetic","price":20.00,"variants":[
                          {"size":"M","colour":"Signal","stock":6,"priceDelta":0},
                          {"size":"L","colour":"Navy","stock":3,"priceDelta":2.00}]}
                        """.formatted(UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.variants", hasSize(2)))
                .andExpect(jsonPath("$.stock").value(9))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(reply, "$.id");
    }

    private static String variantId(String productJson, int index) {
        return JsonPath.read(productJson, "$.variants[" + index + "].id");
    }

    private String read(String id) throws Exception {
        return mockMvc.perform(get("/api/products/" + id)).andReturn().getResponse().getContentAsString();
    }

    @Test
    void aProductWithoutVariantsKeepsAnEmptyListAndItsOwnStock() throws Exception {
        mockMvc.perform(post("/api/products").contentType(JSON)
                        .content("{\"name\":\"Plain\",\"description\":\"d\",\"price\":5,\"stock\":4}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.variants", hasSize(0)))
                .andExpect(jsonPath("$.stock").value(4));
    }

    @Test
    void variantsCarryTheirOwnStockAndPriceAndTheProductSumsThem() throws Exception {
        var id = createWithVariants();

        mockMvc.perform(get("/api/products/" + id))
                .andExpect(jsonPath("$.stock").value(9))
                .andExpect(jsonPath("$.variants[0].size").value("M"))
                .andExpect(jsonPath("$.variants[0].stock").value(6))
                .andExpect(jsonPath("$.variants[0].price").value(20.00))
                .andExpect(jsonPath("$.variants[1].colour").value("Navy"))
                .andExpect(jsonPath("$.variants[1].priceDelta").value(2.00))
                .andExpect(jsonPath("$.variants[1].price").value(22.00));
    }

    @Test
    void editingKeepsTheVariantsWhoseIdIsSentAndRemovesTheOthers() throws Exception {
        var id = createWithVariants();
        var before = read(id);
        var kept = variantId(before, 0);

        mockMvc.perform(put("/api/products/" + id).contentType(JSON).content("""
                        {"name":"Tee","description":"d","price":20.00,"variants":[
                          {"id":"%s","size":"M","colour":"Signal","stock":8,"priceDelta":0},
                          {"size":"S","colour":"Green","priceDelta":-1.00}]}
                        """.formatted(kept)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.variants", hasSize(2)))
                .andExpect(jsonPath("$.variants[0].id").value(kept))
                .andExpect(jsonPath("$.variants[0].stock").value(8))
                .andExpect(jsonPath("$.variants[1].stock").value(0))
                .andExpect(jsonPath("$.variants[1].price").value(19.00));

        // Without "variants" the form leaves them as they are.
        mockMvc.perform(put("/api/products/" + id).contentType(JSON)
                        .content("{\"name\":\"Tee\",\"description\":\"d\",\"price\":21.00}"))
                .andExpect(jsonPath("$.variants", hasSize(2)));

        // An empty list removes them all.
        mockMvc.perform(put("/api/products/" + id).contentType(JSON)
                        .content("{\"name\":\"Tee\",\"description\":\"d\",\"price\":21.00,\"variants\":[]}"))
                .andExpect(jsonPath("$.variants", hasSize(0)));
    }

    @Test
    void invalidVariantsAreRefusedAndChangeNothing() throws Exception {
        var id = createWithVariants();
        var put = "{\"name\":\"Tee\",\"description\":\"d\",\"price\":20.00,\"variants\":%s}";

        for (var variants : new String[] {
                "[{\"size\":\"M\",\"colour\":\"\",\"stock\":1}]",
                "[{\"size\":\" \",\"colour\":\"Red\",\"stock\":1}]",
                "[{\"size\":\"M\",\"colour\":\"Red\",\"stock\":1},{\"size\":\"m\",\"colour\":\"RED\",\"stock\":1}]",
                "[{\"size\":\"M\",\"colour\":\"Red\",\"stock\":-1}]",
                "[{\"size\":\"M\",\"colour\":\"Red\",\"stock\":1,\"priceDelta\":-25}]",
                "[{\"id\":\"" + UUID.randomUUID() + "\",\"size\":\"M\",\"colour\":\"Red\",\"stock\":1}]"}) {
            mockMvc.perform(put("/api/products/" + id).contentType(JSON).content(put.formatted(variants)))
                    .andExpect(status().isBadRequest());
        }

        var tooMany = new StringBuilder("[");
        for (int index = 0; index < 21; index++) {
            tooMany.append(index == 0 ? "" : ",")
                    .append("{\"size\":\"S").append(index).append("\",\"colour\":\"Red\",\"stock\":1}");
        }
        mockMvc.perform(put("/api/products/" + id).contentType(JSON).content(put.formatted(tooMany + "]")))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/products/" + id)).andExpect(jsonPath("$.variants", hasSize(2)));
    }

    @Test
    void aProductWithVariantsCannotBeAddedWithoutChoosingOne() throws Exception {
        var id = createWithVariants();

        mockMvc.perform(post("/api/cart/items").contentType(JSON)
                        .content("{\"productId\":\"" + id + "\",\"quantity\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("variant-required"));
        mockMvc.perform(post("/api/cart/items").contentType(JSON)
                        .content("{\"productId\":\"" + id + "\",\"variantId\":\"" + UUID.randomUUID()
                                + "\",\"quantity\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("unknown-variant"));
        mockMvc.perform(get("/api/cart")).andExpect(jsonPath("$.items", hasSize(0)));
    }

    @Test
    void aProductWithoutVariantsRefusesAVariant() throws Exception {
        var plain = JsonPath.<String>read(mockMvc.perform(post("/api/products").contentType(JSON)
                        .content("{\"name\":\"Plain\",\"description\":\"d\",\"price\":5,\"stock\":4}"))
                .andReturn().getResponse().getContentAsString(), "$.id");

        mockMvc.perform(post("/api/cart/items").contentType(JSON)
                        .content("{\"productId\":\"" + plain + "\",\"variantId\":\"" + UUID.randomUUID()
                                + "\",\"quantity\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("unknown-variant"));
    }

    @Test
    void theCartLineRecordsTheVariantItsPriceAndItsOwnStockLimit() throws Exception {
        var id = createWithVariants();
        var product = read(id);
        var navy = variantId(product, 1);
        var signal = variantId(product, 0);

        mockMvc.perform(post("/api/cart/items").contentType(JSON).content(
                        "{\"productId\":\"" + id + "\",\"variantId\":\"" + navy + "\",\"quantity\":2}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].variantId").value(navy))
                .andExpect(jsonPath("$.items[0].variant").value("L / Navy"))
                .andExpect(jsonPath("$.items[0].unitPrice").value(22.00))
                .andExpect(jsonPath("$.items[0].lineSubtotal").value(44.00));

        // Navy has three units: a fourth is refused although the Product has nine in all.
        mockMvc.perform(post("/api/cart/items").contentType(JSON).content(
                        "{\"productId\":\"" + id + "\",\"variantId\":\"" + navy + "\",\"quantity\":2}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.available").value(3));

        // Another variant of the same Product is its own line.
        mockMvc.perform(post("/api/cart/items").contentType(JSON).content(
                        "{\"productId\":\"" + id + "\",\"variantId\":\"" + signal + "\",\"quantity\":6}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)));
        mockMvc.perform(post("/api/cart/items").contentType(JSON).content(
                        "{\"productId\":\"" + id + "\",\"variantId\":\"" + signal + "\",\"quantity\":1}"))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/cart/items/" + id + "?variantId=" + navy).contentType(JSON)
                        .content("{\"quantity\":1}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].quantity").value(1));
        mockMvc.perform(delete("/api/cart/items/" + id + "?variantId=" + navy))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].variantId").value(signal));
    }

    @Test
    void aProductWithVariantsInTheCartCannotBeDeleted() throws Exception {
        var id = createWithVariants();
        mockMvc.perform(post("/api/cart/items").contentType(JSON).content(
                "{\"productId\":\"" + id + "\",\"variantId\":\"" + variantId(read(id), 0) + "\",\"quantity\":1}"));

        mockMvc.perform(delete("/api/products/" + id)).andExpect(status().isConflict());
    }

    @Test
    void variantStockUsesTheSameAdjustmentsAndHistoryAsAProduct() throws Exception {
        var id = createWithVariants();
        var navy = variantId(read(id), 1);

        // The no-database test profile has no security: the administrator endpoints are reachable.
        var adjusted = mockMvc.perform(post("/api/admin/stock/" + navy + "/adjustments").contentType(JSON)
                        .content("{\"action\":\"ADD\",\"quantity\":4,\"reason\":\"Delivery\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat((int) JsonPath.read(adjusted, "$.stockAfter")).isEqualTo(7);

        mockMvc.perform(get("/api/admin/stock/" + navy + "/history"))
                .andExpect(jsonPath("$.items[0].reason").value("Delivery"));
        mockMvc.perform(get("/api/products/" + id))
                .andExpect(jsonPath("$.variants[1].stock").value(7))
                .andExpect(jsonPath("$.stock").value(13));
    }
}

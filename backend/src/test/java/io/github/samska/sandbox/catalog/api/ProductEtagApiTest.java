package io.github.samska.sandbox.catalog.api;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import io.github.samska.sandbox.support.NoDatabaseTest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@NoDatabaseTest
class ProductEtagApiTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp(@Autowired WebApplicationContext context, @Autowired ProductEtagFilter filter) {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).addFilters(filter).build();
    }

    private String createProduct(String name) throws Exception {
        var body = mockMvc.perform(post("/api/products").contentType("application/json")
                        .content("{\"name\":\"" + name + "\",\"description\":\"A bench.\",\"price\":10.00}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    @Test
    void detailGetsAnEtagAndAnUnchangedRepeatIs304() throws Exception {
        var id = createProduct("Etag Bench");
        var first = mockMvc.perform(get("/api/products/" + id)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-cache")).andReturn().getResponse();
        var etag = first.getHeader("ETag");
        assertThat(etag).startsWith("W/\"");

        var repeat = mockMvc.perform(get("/api/products/" + id).header("If-None-Match", etag))
                .andExpect(status().isNotModified()).andReturn().getResponse();
        assertThat(repeat.getContentAsString()).isEmpty();
        assertThat(repeat.getHeader("ETag")).isEqualTo(etag);
    }

    @Test
    void anEditChangesTheTagSoNothingStaleIsServed() throws Exception {
        var id = createProduct("Etag Lamp");
        var etag = mockMvc.perform(get("/api/products/" + id)).andReturn().getResponse().getHeader("ETag");

        mockMvc.perform(put("/api/products/" + id).contentType("application/json")
                        .content("{\"name\":\"Etag Lamp\",\"description\":\"A bench.\",\"price\":12.50}"))
                .andExpect(status().isOk());

        var after = mockMvc.perform(get("/api/products/" + id).header("If-None-Match", etag))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertThat(after.getHeader("ETag")).isNotEqualTo(etag);
        assertThat(after.getContentAsString()).contains("12.5");
    }

    @Test
    void theListIsTaggedToo() throws Exception {
        createProduct("Etag List");
        var etag = mockMvc.perform(get("/api/products?size=50")).andExpect(status().isOk())
                .andReturn().getResponse().getHeader("ETag");
        assertThat(etag).isNotNull();
        mockMvc.perform(get("/api/products?size=50").header("If-None-Match", etag)).andExpect(status().isNotModified());
    }

    @Test
    void otherEndpointsAreNotTagged() throws Exception {
        mockMvc.perform(get("/api/cart")).andExpect(header().doesNotExist("ETag"));
    }
}

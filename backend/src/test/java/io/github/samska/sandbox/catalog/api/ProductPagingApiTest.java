package io.github.samska.sandbox.catalog.api;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import io.github.samska.sandbox.support.NoDatabaseTest;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@NoDatabaseTest
class ProductPagingApiTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp(@Autowired WebApplicationContext applicationContext) throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext).build();
        if (count() == 0) {
            for (int i = 1; i <= 5; i++) {
                create("Pageable Lamp " + i);
            }
            create("Pageable 50%_off Sign");
        }
    }

    private int count() throws Exception {
        var body = mockMvc.perform(get("/api/products?q=Pageable&size=50")).andReturn().getResponse().getContentAsString();
        return com.jayway.jsonpath.JsonPath.read(body, "$.items.length()");
    }

    private void create(String name) throws Exception {
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"description\":\"For paging.\",\"price\":9.50}"))
                .andExpect(status().isCreated());
    }

    @Test
    void returnsTheRequestedPageAndTheTotalOverAllPages() throws Exception {
        mockMvc.perform(get("/api/products?q=Pageable Lamp&page=2&size=2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.items[*].name", contains("Pageable Lamp 3", "Pageable Lamp 4")))
                .andExpect(jsonPath("$.page").value(2))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.total").value(5));
    }

    @Test
    void anEmptyPageBeyondTheEndStillReportsTheTotal() throws Exception {
        mockMvc.perform(get("/api/products?q=Pageable Lamp&page=9&size=2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)))
                .andExpect(jsonPath("$.total").value(5));
    }

    @Test
    void searchesByNameInAnyCaseAndTreatsWildcardsAsText() throws Exception {
        mockMvc.perform(get("/api/products?q=pageable lamp 1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1));
        mockMvc.perform(get("/api/products").param("q", "50%_off"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].name", contains("Pageable 50%_off Sign")));
        mockMvc.perform(get("/api/products").param("q", "%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1));
    }

    @Test
    void searchIgnoresAccentsInBothDirections() throws Exception {
        var body = mockMvc.perform(get("/api/products").param("q", "acentuada"))
                .andReturn().getResponse().getContentAsString();
        if ((int) com.jayway.jsonpath.JsonPath.read(body, "$.items.length()") == 0) {
            create("Caneca Acentuada de Café");
        }

        mockMvc.perform(get("/api/products").param("q", "cafe"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].name", hasItem("Caneca Acentuada de Café")));
        mockMvc.perform(get("/api/products").param("q", "ACENTUÁDA DE CAFÉ"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].name", hasItem("Caneca Acentuada de Café")));
    }

    @Test
    void aBlankSearchMeansNoSearch() throws Exception {
        mockMvc.perform(get("/api/products").param("q", "  ").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)));
    }

    @Test
    void usesPageOneWithEightProductsByDefault() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(8));
    }

    @Test
    void rejectsInvalidPagingAndOverlongSearch() throws Exception {
        mockMvc.perform(get("/api/products?page=0")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/products?size=0")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/products?size=51")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/products?page=abc")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/products?q=" + "x".repeat(101))).andExpect(status().isBadRequest());
    }
}

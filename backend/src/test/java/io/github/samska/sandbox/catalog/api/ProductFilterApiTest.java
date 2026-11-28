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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@NoDatabaseTest
class ProductFilterApiTest {

    private MockMvc mockMvc;

    @BeforeEach
    void setUp(@Autowired WebApplicationContext applicationContext) throws Exception {
        mockMvc = MockMvcBuilders.webAppContextSetup(applicationContext).build();
        var existing = mockMvc.perform(get("/api/products?q=Filterable&size=50")).andReturn().getResponse()
                .getContentAsString();
        if ((Integer) com.jayway.jsonpath.JsonPath.read(existing, "$.total") == 0) {
            create("Filterable Zest Grater", "12.00", "\"Kitchen\"");
            create("Filterable Axe", "40.00", "\"Workshop\"");
            create("Filterable Ladle", "5.50", "\"Kitchen\"");
            create("Filterable Pouch", "20.00", "null");
        }
    }

    private String create(String name, String price, String category) throws Exception {
        return mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"" + name + "\",\"description\":\"For filters.\",\"price\":" + price
                                + ",\"category\":" + category + "}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void filtersByCategoryAndKeepsTheTotalForThatFilter() throws Exception {
        mockMvc.perform(get("/api/products?q=Filterable&category=Kitchen"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.items[*].category", contains("Kitchen", "Kitchen")));
    }

    @Test
    void combinesSearchCategoryAndSort() throws Exception {
        mockMvc.perform(get("/api/products?q=filterable&category=Kitchen&sort=price_asc"))
                .andExpect(jsonPath("$.items[*].name", contains("Filterable Ladle", "Filterable Zest Grater")));
        mockMvc.perform(get("/api/products?q=filterable&category=Kitchen&sort=price_desc"))
                .andExpect(jsonPath("$.items[*].name", contains("Filterable Zest Grater", "Filterable Ladle")));
    }

    @Test
    void sortsByNameByDefaultAndByNewestOnRequest() throws Exception {
        mockMvc.perform(get("/api/products?q=Filterable"))
                .andExpect(jsonPath("$.items[*].name", contains(
                        "Filterable Axe", "Filterable Ladle", "Filterable Pouch", "Filterable Zest Grater")));
        mockMvc.perform(get("/api/products?q=Filterable&sort=newest"))
                .andExpect(jsonPath("$.items[*].name", contains(
                        "Filterable Pouch", "Filterable Ladle", "Filterable Axe", "Filterable Zest Grater")));
    }

    @Test
    void aProductWithoutACategoryAppearsOnlyWhenNotFiltering() throws Exception {
        mockMvc.perform(get("/api/products?q=Filterable Pouch"))
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].category").doesNotExist());
        mockMvc.perform(get("/api/products?q=Filterable Pouch&category=Home"))
                .andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void rejectsAnUnknownCategoryAndAnUnknownSort() throws Exception {
        mockMvc.perform(get("/api/products?category=Garden")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/products?sort=cheapest")).andExpect(status().isBadRequest());
    }

    @Test
    void rejectsAnUnknownCategoryWhenSaving() throws Exception {
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Bad\",\"description\":\"x\",\"price\":1,\"category\":\"Garden\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void anAdminCanChangeAProductCategory() throws Exception {
        var body = create("Filterable Movable", "3.00", "\"Home\"");
        String id = com.jayway.jsonpath.JsonPath.read(body, "$.id");

        mockMvc.perform(put("/api/products/" + id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Filterable Movable\",\"description\":\"x\",\"price\":3.00,"
                                + "\"category\":\"Bags\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.category").value("Bags"));
        mockMvc.perform(get("/api/products?q=Filterable Movable&category=Bags"))
                .andExpect(jsonPath("$.total").value(1));
    }
}

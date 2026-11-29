package io.github.samska.sandbox.catalog.csv;

import java.nio.charset.StandardCharsets;
import java.util.List;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import io.github.samska.sandbox.support.EnforcedApplication;
import io.github.samska.sandbox.support.EnforcedApplication.Client;

import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_EMAIL;
import static io.github.samska.sandbox.support.EnforcedApplication.ADMIN_PASSWORD;
import static org.assertj.core.api.Assertions.assertThat;

/** SS-136 against the real database: export, preview, one-transaction import, and hostile files. */
class CatalogCsvApiTest {

    private static final String HEADER = "number,name,category,price,stock,description\r\n";

    private static EnforcedApplication app;

    @BeforeAll
    static void start() {
        app = EnforcedApplication.start();
    }

    @AfterAll
    static void stop() {
        app.close();
    }

    private static Client admin() throws Exception {
        var client = app.client();
        assertThat(client.post("/api/auth/login",
                "{\"email\":\"" + ADMIN_EMAIL + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}").status()).isEqualTo(200);
        return client;
    }

    private static String create(Client admin, String name, String category, String price, int stock)
            throws Exception {
        var reply = admin.post("/api/products", "{\"name\":\"" + name + "\",\"description\":\"Desc of " + name
                + "\",\"price\":" + price + ",\"stock\":" + stock
                + (category == null ? "" : ",\"category\":\"" + category + "\"") + "}");
        assertThat(reply.status()).as(reply.body()).isEqualTo(201);
        return JsonPath.read(reply.body(), "$.id");
    }

    /** Posts raw CSV text with the session and XSRF cookie of {@code admin}. */
    private static EnforcedApplication.Reply csv(Client admin, String path, String body) throws Exception {
        return admin.postRaw(path, body.getBytes(StandardCharsets.UTF_8), "text/csv");
    }

    @Test
    void anExportImportsBackUnchangedAndChangesNothing() throws Exception {
        var admin = admin();
        create(admin, "Round Trip Mug", "Kitchen", "12.50", 7);
        create(admin, "Quote, \\\"Comma\\\" Lamp", null, "99.00", 2);

        var export = admin.get("/api/admin/catalog/export");
        assertThat(export.status()).isEqualTo(200);
        assertThat(export.raw().headers().firstValue("Content-Disposition")).hasValueSatisfying(
                value -> assertThat(value).contains("attachment").contains(".csv"));
        assertThat(export.body()).startsWith(HEADER);

        var preview = csv(admin, "/api/admin/catalog/import/preview", export.body());
        assertThat(preview.status()).as(preview.body()).isEqualTo(200);
        assertThat((int) JsonPath.read(preview.body(), "$.unchanged"))
                .isEqualTo((int) JsonPath.read(preview.body(), "$.rows.length()"))
                .isGreaterThanOrEqualTo(2);
        assertThat((int) JsonPath.read(preview.body(), "$.updated")).isZero();
        assertThat((int) JsonPath.read(preview.body(), "$.created")).isZero();
        assertThat((int) JsonPath.read(preview.body(), "$.errors")).isZero();

        var applied = csv(admin, "/api/admin/catalog/import", export.body());
        assertThat(applied.status()).as(applied.body()).isEqualTo(200);
        assertThat(admin.get("/api/admin/catalog/export").body()).isEqualTo(export.body());
    }

    @Test
    void updatesRowsByCatalogNumberAndCreatesRowsWithoutOne() throws Exception {
        var admin = admin();
        String id = create(admin, "Import Target", "Home", "10.00", 3);
        var export = admin.get("/api/admin/catalog/export").body();
        var line = export.lines().filter(row -> row.contains("Import Target")).findFirst().orElseThrow();
        String number = line.substring(0, line.indexOf(','));

        var file = HEADER
                + number + ",Import Target Renamed,Workshop,15.25,9,\"New, description\"\r\n"
                + ",Brand New Item,,5.00,4,Fresh from the file\r\n";
        var preview = csv(admin, "/api/admin/catalog/import/preview", file);
        assertThat((int) JsonPath.read(preview.body(), "$.updated")).isEqualTo(1);
        assertThat((int) JsonPath.read(preview.body(), "$.created")).isEqualTo(1);
        assertThat((int) JsonPath.read(preview.body(), "$.rows[0].line")).isEqualTo(2);

        var applied = csv(admin, "/api/admin/catalog/import", file);
        assertThat(applied.status()).as(applied.body()).isEqualTo(200);

        var product = admin.get("/api/products/" + id).body();
        assertThat((String) JsonPath.read(product, "$.name")).isEqualTo("Import Target Renamed");
        assertThat((String) JsonPath.read(product, "$.category")).isEqualTo("Workshop");
        assertThat(((Number) JsonPath.read(product, "$.price")).doubleValue()).isEqualTo(15.25);
        assertThat((int) JsonPath.read(product, "$.stock")).isEqualTo(9);
        assertThat((String) JsonPath.read(product, "$.description")).isEqualTo("New, description");
        assertThat(admin.get("/api/admin/catalog/export").body()).contains("Brand New Item,,5.00,4,Fresh from the file");
        var history = admin.get("/api/admin/stock/" + id + "/history").body();
        assertThat((List<String>) JsonPath.read(history, "$.items[*].reason")).first().isEqualTo("Catalog CSV import");
    }

    @Test
    void aFileWithAnyErrorReportsLinesAndAppliesNothing() throws Exception {
        var admin = admin();
        String id = create(admin, "Stays Put", null, "10.00", 3);
        var export = admin.get("/api/admin/catalog/export").body();
        var line = export.lines().filter(row -> row.contains("Stays Put")).findFirst().orElseThrow();
        String number = line.substring(0, line.indexOf(','));

        var file = HEADER
                + number + ",Would Change,,11.00,3,ok\r\n"
                + ",Bad Category,Garden,1.00,1,x\r\n"
                + ",Negative,,-4,1,x\r\n"
                + "0099999,Unknown Number,,1.00,1,x\r\n"
                + ",Short row\r\n";
        var preview = csv(admin, "/api/admin/catalog/import/preview", file);

        assertThat(preview.status()).isEqualTo(200);
        assertThat((int) JsonPath.read(preview.body(), "$.errors")).isEqualTo(4);
        assertThat((String) JsonPath.read(preview.body(), "$.rows[1].message")).isEqualTo("Unknown category");
        assertThat((int) JsonPath.read(preview.body(), "$.rows[2].line")).isEqualTo(4);
        assertThat((String) JsonPath.read(preview.body(), "$.rows[2].message")).contains("negative");
        assertThat((String) JsonPath.read(preview.body(), "$.rows[3].message")).contains("Unknown catalog number");
        assertThat((String) JsonPath.read(preview.body(), "$.rows[4].message")).contains("columns");

        var applied = csv(admin, "/api/admin/catalog/import", file);
        assertThat(applied.status()).isEqualTo(409);
        assertThat((String) JsonPath.read(applied.body(), "$.code")).isEqualTo("has-errors");
        assertThat((String) JsonPath.read(admin.get("/api/products/" + id).body(), "$.name")).isEqualTo("Stays Put");
    }

    @Test
    void hostileCellsAreNeutralisedOnExportAndStoredAsPlainText() throws Exception {
        var admin = admin();
        var file = HEADER
                + ",=HYPERLINK(\"http://evil.example\"),,1.00,1,\"+cmd|' /C calc'!A0\"\r\n"
                + ",@SUM(1+1),,2.00,1,-2+3\r\n";

        assertThat(csv(admin, "/api/admin/catalog/import", file).status()).isEqualTo(200);

        var export = admin.get("/api/admin/catalog/export").body();
        assertThat(export).contains("'=HYPERLINK(").contains("'@SUM(1+1)").contains("'+cmd|").contains("'-2+3");
        // No cell of the export starts with a formula character.
        export.lines().skip(1).forEach(row -> assertThat(row).doesNotStartWith("="));
        var again = csv(admin, "/api/admin/catalog/import/preview", export);
        assertThat((int) JsonPath.read(again.body(), "$.errors")).isZero();
    }

    @Test
    void refusesFilesThatCannotBeReadAndAnyoneButTheAdministrator() throws Exception {
        var admin = admin();
        var tooMany = new StringBuilder(HEADER);
        for (int row = 0; row < 501; row++) {
            tooMany.append(",Row ").append(row).append(",,1.00,1,x\r\n");
        }

        assertThat(csv(admin, "/api/admin/catalog/import/preview", "").status()).isEqualTo(400);
        assertThat(csv(admin, "/api/admin/catalog/import/preview", "a,b\r\n1,2\r\n").status()).isEqualTo(400);
        assertThat(csv(admin, "/api/admin/catalog/import/preview", tooMany.toString()).status()).isEqualTo(400);
        assertThat(csv(admin, "/api/admin/catalog/import/preview", "x".repeat(1_048_577)).status()).isEqualTo(400);
        var binary = admin.postRaw("/api/admin/catalog/import/preview", new byte[] {(byte) 0xC3, 0x28}, "text/csv");
        assertThat(binary.status()).isEqualTo(400);

        var shopper = app.customer("csv-snoop@example.test");
        assertThat(shopper.get("/api/admin/catalog/export").status()).isEqualTo(403);
        assertThat(csv(shopper, "/api/admin/catalog/import", HEADER).status()).isEqualTo(403);
        assertThat(app.client().get("/api/admin/catalog/export").status()).isEqualTo(401);
    }
}

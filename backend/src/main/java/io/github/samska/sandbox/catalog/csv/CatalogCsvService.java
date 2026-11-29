package io.github.samska.sandbox.catalog.csv;

import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

import io.github.samska.sandbox.atomic.Atomically;
import io.github.samska.sandbox.audit.AuditKind;
import io.github.samska.sandbox.audit.AuditLog;
import io.github.samska.sandbox.catalog.Product;
import io.github.samska.sandbox.catalog.ProductId;
import io.github.samska.sandbox.catalog.application.ProductApplicationService;
import io.github.samska.sandbox.catalog.application.ProductSnapshot;
import io.github.samska.sandbox.catalog.application.ProductStore;
import io.github.samska.sandbox.inventory.StockAction;
import io.github.samska.sandbox.inventory.application.Inventory;

/**
 * Catalog import and export as CSV (SS-136). Columns: {@code number, name, category, price, stock, description}.
 * A row with a catalog number updates that Product; a row without one creates a Product. The import is
 * checked as a whole first and applied in one transaction, so a file with any error changes nothing.
 */
@Service
public class CatalogCsvService {

    public static final int MAX_BYTES = 1_048_576;
    public static final int MAX_ROWS = 500;
    static final List<String> HEADER = List.of("number", "name", "category", "price", "stock", "description");
    static final int NAME_MAX = 120;
    static final int DESCRIPTION_MAX = 2000;
    private static final String REASON = "Catalog CSV import";
    private static final Pattern DIGITS = Pattern.compile("\\d{1,9}");
    private static final Pattern PRICE = Pattern.compile("\\d{1,7}(\\.\\d{1,2})?");

    public enum Result {
        NEW, UPDATE, UNCHANGED, ERROR
    }

    /** One row of the file as shown in the preview; every cell is text as written. */
    public record Entry(int line, String number, String name, String category, String price, String stock,
            Result result, String message) {
    }

    public record Preview(List<Entry> rows, int created, int updated, int unchanged, int errors) {
    }

    public record Applied(int created, int updated, int unchanged) {
    }

    private record Planned(Result result, ProductId id, String mediaKey, String name, String description,
            BigDecimal price, String category, int stock, boolean stockChanged) {
    }

    private record Analysis(Preview preview, List<Planned> planned) {
    }

    private final ProductStore productStore;
    private final ProductApplicationService products;
    private final Inventory inventory;
    private final AuditLog audit;
    private final Atomically atomically;

    public CatalogCsvService(ProductStore productStore, ProductApplicationService products, Inventory inventory,
            AuditLog audit, Atomically atomically) {
        this.productStore = productStore;
        this.products = products;
        this.inventory = inventory;
        this.audit = audit;
        this.atomically = atomically;
    }

    public String export() {
        var state = currentState();
        var rows = new ArrayList<List<String>>();
        rows.add(HEADER);
        state.byNumber().entrySet().stream().sorted(Map.Entry.comparingByKey()).forEach(entry -> {
            var snapshot = entry.getValue();
            var product = snapshot.product();
            rows.add(List.of(
                    number(entry.getKey()),
                    product.name(),
                    product.category() == null ? "" : product.category(),
                    product.price().setScale(2, java.math.RoundingMode.UNNECESSARY).toPlainString(),
                    String.valueOf(state.stockOf(product.id().value())),
                    product.description()));
        });
        return CsvFormat.write(rows);
    }

    public Preview preview(byte[] file) {
        return analyse(file).preview();
    }

    public Applied apply(byte[] file) {
        var analysis = analyse(file);
        if (analysis.preview().errors() > 0) {
            throw new ImportHasErrorsException();
        }
        var preview = analysis.preview();
        atomically.run(() -> {
            for (var plan : analysis.planned()) {
                switch (plan.result()) {
                    case NEW -> {
                        var created = products.createProduct(
                                plan.name(), plan.description(), plan.price(), null, plan.category());
                        inventory.setOnHand(created.id().value(), plan.stock(), REASON);
                    }
                    case UPDATE -> {
                        products.updateProduct(plan.id(), plan.name(), plan.description(), plan.price(),
                                plan.mediaKey(), plan.category());
                        if (plan.stockChanged()) {
                            inventory.adjust(plan.id().value(), StockAction.SET, plan.stock(), REASON);
                        }
                    }
                    default -> {
                    }
                }
            }
            if (preview.created() + preview.updated() > 0) {
                audit.record(AuditKind.CATALOG, "Catalog CSV",
                        preview.updated() + " updated, " + preview.created() + " created");
            }
            return null;
        });
        return new Applied(preview.created(), preview.updated(), preview.unchanged());
    }

    /** The Products now, by catalog number, with their stock (the sum of the variants when there are any). */
    private record State(Map<Long, ProductSnapshot> byNumber, Map<UUID, Integer> stock, Set<UUID> withVariants) {

        int stockOf(UUID productId) {
            return stock.getOrDefault(productId, 0);
        }
    }

    private State currentState() {
        var numbers = productStore.catalogNumbers();
        var byNumber = new HashMap<Long, ProductSnapshot>();
        var ids = new ArrayList<UUID>();
        for (var snapshot : productStore.findAll()) {
            var id = snapshot.product().id().value();
            var number = numbers.get(id);
            if (number != null) {
                byNumber.put(number, snapshot);
                ids.add(id);
            }
        }
        var variants = productStore.variantsOf(ids);
        var keys = new ArrayList<>(ids);
        variants.values().forEach(list -> list.forEach(variant -> keys.add(variant.id())));
        var available = inventory.available(keys);
        var stock = new HashMap<UUID, Integer>();
        for (var id : ids) {
            var list = variants.get(id);
            stock.put(id, list == null || list.isEmpty()
                    ? available.getOrDefault(id, 0)
                    : list.stream().mapToInt(variant -> available.getOrDefault(variant.id(), 0)).sum());
        }
        var withVariants = new HashSet<UUID>();
        variants.forEach((id, list) -> {
            if (!list.isEmpty()) {
                withVariants.add(id);
            }
        });
        return new State(byNumber, stock, withVariants);
    }

    private Analysis analyse(byte[] file) {
        if (file == null || file.length == 0) {
            throw new CatalogCsvException("The file is empty");
        }
        if (file.length > MAX_BYTES) {
            throw new CatalogCsvException("The file is larger than 1 MB");
        }
        var records = CsvFormat.read(decode(file));
        if (records.isEmpty()) {
            throw new CatalogCsvException("The file is empty");
        }
        var header = records.get(0).cells().stream().map(cell -> cell.strip().toLowerCase()).toList();
        if (!header.equals(HEADER)) {
            throw new CatalogCsvException("The first line must be: " + String.join(",", HEADER));
        }
        if (records.size() - 1 > MAX_ROWS) {
            throw new CatalogCsvException("The file has more than " + MAX_ROWS + " rows");
        }

        var state = currentState();
        var seenNumbers = new HashMap<Long, Integer>();
        var entries = new ArrayList<Entry>();
        var planned = new ArrayList<Planned>();
        int created = 0;
        int updated = 0;
        int unchanged = 0;
        int errors = 0;

        for (var record : records.subList(1, records.size())) {
            var cells = record.cells().stream().map(CsvFormat::restore).toList();
            var outcome = row(record.line(), cells, state, seenNumbers);
            entries.add(outcome.entry());
            if (outcome.plan() != null) {
                planned.add(outcome.plan());
            }
            switch (outcome.entry().result()) {
                case NEW -> created++;
                case UPDATE -> updated++;
                case UNCHANGED -> unchanged++;
                case ERROR -> errors++;
            }
        }
        return new Analysis(new Preview(entries, created, updated, unchanged, errors), planned);
    }

    private record Outcome(Entry entry, Planned plan) {
    }

    private Outcome row(int line, List<String> cells, State state, Map<Long, Integer> seenNumbers) {
        if (cells.size() != HEADER.size()) {
            return failed(line, cells, "Expected " + HEADER.size() + " columns, found " + cells.size());
        }
        var numberCell = cells.get(0).strip();
        var name = cells.get(1);
        var categoryCell = cells.get(2).strip();
        var priceCell = cells.get(3).strip();
        var stockCell = cells.get(4).strip();
        var description = cells.get(5);

        Long number = null;
        if (!numberCell.isEmpty()) {
            if (!DIGITS.matcher(numberCell).matches()) {
                return failed(line, cells, "The catalog number must be digits");
            }
            number = Long.parseLong(numberCell);
            if (!state.byNumber().containsKey(number)) {
                return failed(line, cells, "Unknown catalog number " + numberCell);
            }
            var earlier = seenNumbers.put(number, line);
            if (earlier != null) {
                return failed(line, cells, "Catalog number " + numberCell + " is repeated (line " + earlier + ")");
            }
        }
        if (name.isBlank()) {
            return failed(line, cells, "The name is required");
        }
        if (name.length() > NAME_MAX) {
            return failed(line, cells, "The name is longer than " + NAME_MAX + " characters");
        }
        if (!categoryCell.isEmpty() && !Product.CATEGORIES.contains(categoryCell)) {
            return failed(line, cells, "Unknown category");
        }
        var category = categoryCell.isEmpty() ? null : categoryCell;
        if (priceCell.startsWith("-")) {
            return failed(line, cells, "The price must not be negative");
        }
        if (!PRICE.matcher(priceCell).matches()) {
            return failed(line, cells, "The price must be a number with at most two decimals");
        }
        var price = new BigDecimal(priceCell);
        if (!DIGITS.matcher(stockCell).matches() || Long.parseLong(stockCell) > Inventory.MAX_ON_HAND) {
            return failed(line, cells, "The stock must be a whole number from 0 to " + Inventory.MAX_ON_HAND);
        }
        int stock = Integer.parseInt(stockCell);
        if (description.isBlank()) {
            return failed(line, cells, "The description is required");
        }
        if (description.length() > DESCRIPTION_MAX) {
            return failed(line, cells, "The description is longer than " + DESCRIPTION_MAX + " characters");
        }

        if (number == null) {
            var plan = new Planned(Result.NEW, null, null, name, description, price, category, stock, true);
            return new Outcome(entry(line, cells, Result.NEW, ""), plan);
        }
        var existing = state.byNumber().get(number).product();
        int currentStock = state.stockOf(existing.id().value());
        boolean stockChanged = stock != currentStock;
        if (stockChanged && state.withVariants().contains(existing.id().value())) {
            return failed(line, cells, "Stock is set per variant in the product form");
        }
        boolean same = existing.name().equals(name) && existing.description().equals(description)
                && Objects.equals(existing.category(), category) && existing.price().compareTo(price) == 0
                && !stockChanged;
        if (same) {
            return new Outcome(entry(line, cells, Result.UNCHANGED, ""), null);
        }
        var plan = new Planned(Result.UPDATE, existing.id(), existing.mediaKey(), name, description, price,
                category, stock, stockChanged);
        return new Outcome(entry(line, cells, Result.UPDATE, ""), plan);
    }

    private static Outcome failed(int line, List<String> cells, String message) {
        return new Outcome(entry(line, cells, Result.ERROR, message), null);
    }

    private static Entry entry(int line, List<String> cells, Result result, String message) {
        return new Entry(line, cell(cells, 0), cell(cells, 1), cell(cells, 2), cell(cells, 3), cell(cells, 4),
                result, message);
    }

    private static String cell(List<String> cells, int index) {
        return index < cells.size() ? cells.get(index) : "";
    }

    private static String number(long number) {
        return String.format("%04d", number);
    }

    private static String decode(byte[] file) {
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(file))
                    .toString();
        } catch (CharacterCodingException exception) {
            throw new CatalogCsvException("The file is not valid UTF-8");
        }
    }
}

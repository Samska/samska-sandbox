package io.github.samska.sandbox.catalog.csv;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Plain CSV (RFC 4180): UTF-8, comma separated, fields quoted when they hold a comma, a quote or a line break.
 * Written cells that a spreadsheet would run as a formula (a first character of {@code = + - @}, a tab or a
 * carriage return) get a leading apostrophe; reading removes exactly one, so an export imports back unchanged.
 */
final class CsvFormat {

    /** One record of the file and the line it starts on (the first line is 1). */
    record Record(int line, List<String> cells) {
    }

    private static final Pattern DANGEROUS = Pattern.compile("^'*[=+\\-@\\t\\r].*", Pattern.DOTALL);
    private static final Pattern ESCAPED = Pattern.compile("^'+[=+\\-@\\t\\r].*", Pattern.DOTALL);

    private CsvFormat() {
    }

    static String write(List<List<String>> rows) {
        var out = new StringBuilder();
        for (var row : rows) {
            for (int index = 0; index < row.size(); index++) {
                if (index > 0) {
                    out.append(',');
                }
                out.append(cell(row.get(index)));
            }
            out.append("\r\n");
        }
        return out.toString();
    }

    static String neutralise(String value) {
        return DANGEROUS.matcher(value).matches() ? "'" + value : value;
    }

    static String restore(String value) {
        return ESCAPED.matcher(value).matches() ? value.substring(1) : value;
    }

    private static String cell(String value) {
        var safe = neutralise(value);
        boolean quote = safe.indexOf(',') >= 0 || safe.indexOf('"') >= 0 || safe.indexOf('\n') >= 0
                || safe.indexOf('\r') >= 0;
        return quote ? "\"" + safe.replace("\"", "\"\"") + "\"" : safe;
    }

    /** Splits the text into records. Blank lines are skipped; cells are returned as written, not yet restored. */
    static List<Record> read(String text) {
        var records = new ArrayList<Record>();
        int index = text.startsWith("﻿") ? 1 : 0;
        int line = 1;
        var cells = new ArrayList<String>();
        var cell = new StringBuilder();
        boolean quoted = false;
        boolean wasQuoted = false;
        int recordLine = 1;
        int length = text.length();

        while (index < length) {
            char c = text.charAt(index);
            if (quoted) {
                if (c == '"') {
                    if (index + 1 < length && text.charAt(index + 1) == '"') {
                        cell.append('"');
                        index++;
                    } else {
                        quoted = false;
                    }
                } else {
                    if (c == '\n') {
                        line++;
                    }
                    cell.append(c);
                }
            } else if (c == '"' && cell.isEmpty() && !wasQuoted) {
                quoted = true;
                wasQuoted = true;
            } else if (c == ',') {
                cells.add(cell.toString());
                cell.setLength(0);
                wasQuoted = false;
            } else if (c == '\r' || c == '\n') {
                if (c == '\r' && index + 1 < length && text.charAt(index + 1) == '\n') {
                    index++;
                }
                cells.add(cell.toString());
                cell.setLength(0);
                wasQuoted = false;
                finish(records, cells, recordLine);
                cells = new ArrayList<>();
                line++;
                recordLine = line;
            } else {
                if (wasQuoted) {
                    throw new CatalogCsvException("Line " + line + ": text after a closing quote");
                }
                cell.append(c);
            }
            index++;
        }
        if (quoted) {
            throw new CatalogCsvException("Line " + recordLine + ": a quoted cell is never closed");
        }
        if (!cell.isEmpty() || !cells.isEmpty() || wasQuoted) {
            cells.add(cell.toString());
            finish(records, cells, recordLine);
        }
        return records;
    }

    private static void finish(List<Record> records, List<String> cells, int line) {
        boolean blank = cells.size() == 1 && cells.get(0).isEmpty();
        if (!blank) {
            records.add(new Record(line, List.copyOf(cells)));
        }
    }
}

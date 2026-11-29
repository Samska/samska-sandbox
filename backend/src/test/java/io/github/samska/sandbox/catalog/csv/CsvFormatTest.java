package io.github.samska.sandbox.catalog.csv;

import java.util.List;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CsvFormatTest {

    private static List<String> roundTrip(String... cells) {
        var text = CsvFormat.write(List.of(List.of(cells)));
        return CsvFormat.read(text).get(0).cells().stream().map(CsvFormat::restore).toList();
    }

    @Test
    void cellsThatStartLikeAFormulaAreNeutralisedOnExport() {
        var text = CsvFormat.write(List.of(List.of("=1+1", "+cmd", "-2", "@SUM(A1)", "\tx", "plain")));

        assertThat(text).isEqualTo("'=1+1,'+cmd,'-2,'@SUM(A1),'\tx,plain\r\n");
    }

    @Test
    void anExportReadsBackExactlyIncludingCellsThatLookEscapedAlready() {
        var cells = new String[] {"=HYPERLINK(\"http://evil\")", "'=already", "''@twice", "a,b", "say \"hi\"", "two\nlines",
                "", "'plain"};

        assertThat(roundTrip(cells)).containsExactly(cells);
    }

    @Test
    void readsQuotedFieldsLineBreaksAndTheLineEachRecordStartsOn() {
        var records = CsvFormat.read("﻿a,b\r\n\"x\ny\",\"q\"\"z\"\n\nlast,row");

        assertThat(records).hasSize(3);
        assertThat(records.get(1).cells()).containsExactly("x\ny", "q\"z");
        assertThat(records.get(1).line()).isEqualTo(2);
        assertThat(records.get(2).line()).isEqualTo(5);
    }

    @Test
    void refusesBrokenQuoting() {
        assertThatThrownBy(() -> CsvFormat.read("a,\"never closed\n"))
                .isInstanceOf(CatalogCsvException.class).hasMessageContaining("never closed");
        assertThatThrownBy(() -> CsvFormat.read("a,\"x\"y\n"))
                .isInstanceOf(CatalogCsvException.class).hasMessageContaining("closing quote");
    }
}

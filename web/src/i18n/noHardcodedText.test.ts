import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// SS-138: no user-facing English may be written directly in a component. Text belongs in the message
// catalogs (`src/i18n`) and is read with `t(...)`. This scans every non-test source file for JSX text,
// text-bearing JSX attributes and sentence-like string literals.

const sourceRoot = join(__dirname, "..");
const textAttributes = new Set([
  "aria-label",
  "placeholder",
  "title",
  "alt",
  "label",
  "aria-description",
]);
const entities: Record<string, string> = {
  "&amp;": "&",
  "&lsquo;": "‘",
  "&rsquo;": "’",
  "&ldquo;": "“",
  "&rdquo;": "”",
  "&middot;": "·",
  "&minus;": "−",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&times;": "×",
  "&nbsp;": " ",
};

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory())
      return name === "i18n" || name === "test" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

const hasWords = (text: string) =>
  /[A-Za-z]{2,}/.test(text.replace(/&[a-z]+;/g, (m) => entities[m] ?? ""));
// "Sign in", "Could not save. Try again." and the like; class lists and identifiers are lower case.
// One or a few capitalised words, such as "Inactive" or "Turn on": labels rather than identifiers.
const labelLike = /^[A-Z][a-z]{2,}(?: [A-Za-z]+)*$/;
// Keyboard key names and the fixed English category values the server stores; they are data, not text.
const notText = new Set([
  "Escape",
  "Enter",
  "Tab",
  "Bags",
  "Kitchen",
  "Home",
  "Workshop",
  "Content-Type",
]);

function isComparisonOrLookup(node: ts.Node): boolean {
  const parent = node.parent;
  return (
    ts.isCaseClause(parent) ||
    ts.isElementAccessExpression(parent) ||
    (ts.isBinaryExpression(parent) &&
      [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(
        parent.operatorToken.kind,
      ))
  );
}

const sentenceLike = /^[A-Z][a-z]*(?:[ ,'’][A-Za-z0-9.,'’:;!?()-]+)+$/;

function findings(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const at = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && hasWords(node.getText())) {
      found.push(`${at(node)}: JSX text "${node.getText().replace(/\s+/g, " ").trim()}"`);
    } else if (
      ts.isJsxAttribute(node) &&
      node.initializer !== undefined &&
      ts.isStringLiteral(node.initializer) &&
      textAttributes.has(node.name.getText()) &&
      hasWords(node.initializer.text)
    ) {
      found.push(`${at(node)}: attribute ${node.name.getText()}="${node.initializer.text}"`);
    } else if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      !ts.isImportDeclaration(node.parent) &&
      !ts.isExportDeclaration(node.parent) &&
      !ts.isLiteralTypeNode(node.parent) &&
      !(ts.isJsxAttribute(node.parent) && !labelLike.test((node as ts.StringLiteral).text)) &&
      !isComparisonOrLookup(node) &&
      (sentenceLike.test(node.text) || (labelLike.test(node.text) && !notText.has(node.text)))
    ) {
      found.push(`${at(node)}: string "${node.text}"`);
    } else if (ts.isTemplateHead(node) && sentenceLike.test(node.text.trim())) {
      found.push(`${at(node)}: template "${node.text}"`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

// Files still to be translated (SS-138 continues with the Admin screens); the list only shrinks.
const pending: RegExp[] = [];

describe("user-facing text", () => {
  it("is never written directly in a component", () => {
    const report: string[] = [];
    for (const file of sourceFiles(sourceRoot)) {
      if (pending.some((pattern) => pattern.test(file))) continue;
      for (const item of findings(file))
        report.push(`${file.replace(`${sourceRoot}/`, "")}:${item}`);
    }
    expect(report).toEqual([]);
  });
});

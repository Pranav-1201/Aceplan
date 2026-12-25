// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";

// Roadmap F12: a screen reader can only say what a control does if the control has a name. The browser
// tests check the pages as they open; this reads the source, so it also covers dialogs, menus and
// states that those tests never reach.
const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx") && !file.includes(".test.") && !/components[\\/]ui[\\/]/.test(file))
  .map((file) => `src/${file.replace(/\\/g, "/")}`);

const BUTTONS = ["Button", "button", "SelectTrigger", "CollapsibleTrigger"];
const NOT_CONTROLS = ["div", "span", "p", "li", "tr", "td", "Card"];

type Tag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
const attribute = (tag: Tag, name: string) =>
  tag.attributes.properties.find((p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === name);

// True when the element contains words, or a value that is not another element.
function hasText(node: ts.Node): boolean {
  if (ts.isJsxText(node)) return node.text.trim() !== "";
  if (ts.isJsxElement(node)) return node.children.some(hasText);
  if (ts.isJsxFragment(node)) return node.children.some(hasText);
  if (ts.isJsxSelfClosingElement(node)) return node.tagName.getText() === "img";
  if (ts.isJsxExpression(node)) return !!node.expression && hasText(node.expression);
  if (ts.isParenthesizedExpression(node)) return hasText(node.expression);
  if (ts.isConditionalExpression(node)) return hasText(node.whenTrue) && hasText(node.whenFalse);
  if (ts.isBinaryExpression(node)) return false; // `condition && text`: not always there
  return true;
}

function faults(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const labelled = new Set([...source.text.matchAll(/htmlFor="([^"]+)"/g)].map((m) => m[1]));
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = ts.isJsxElement(node) ? node.openingElement : node;
      const name = tag.tagName.getText();
      const where = `${file}:${source.getLineAndCharacterOfPosition(tag.getStart()).line + 1} ${name}`;
      const id = attribute(tag, "id")?.initializer?.getText().replace(/"/g, "");
      const named = attribute(tag, "aria-label") || attribute(tag, "aria-labelledby") || (id && labelled.has(id));
      const wrapped = !!ts.findAncestor(node.parent, (p) => ts.isJsxElement(p) && ["label", "Label"].includes(p.openingElement.tagName.getText()));
      // What a SelectTrigger contains is its value, not its name.
      const text = name !== "SelectTrigger" && ts.isJsxElement(node) && node.children.some(hasText);
      if (BUTTONS.includes(name) && !named && !text) found.push(`${where}: no name`);
      if (["Input", "Textarea"].includes(name) && !named && !wrapped && !id?.startsWith("{")) found.push(`${where}: no label`);
      if (NOT_CONTROLS.includes(name) && attribute(tag, "onClick")) found.push(`${where}: clickable, but not a button or a link`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

it("reads the component files", () => expect(files.length).toBeGreaterThan(30));

it("gives every control a name and uses real buttons and links", () => {
  expect(files.flatMap(faults)).toEqual([]);
});

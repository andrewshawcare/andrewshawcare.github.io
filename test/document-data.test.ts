import assert from "node:assert/strict";
import { test } from "node:test";
import Markdoc from "@markdoc/markdoc";
import { readFrontmatter, readVariables, type Variables } from "../document-data.ts";

const article = {
  frontmatter: { title: "Article", layout: "article" },
  sourceDirectory: "content",
  destinationDirectory: "dist",
  contentDirectory: "content",
  filename: "index.md",
} satisfies Variables;

test("a page can omit frontmatter or supply a title and layout", () => {
  assert.deepEqual(readFrontmatter(Markdoc.parse("Text"), article.filename), {});
  const node = Markdoc.parse("---\ntitle: Article\nlayout: article\n---\nText");
  assert.deepEqual(readFrontmatter(node, article.filename), article.frontmatter);
});

test("an invalid title identifies the source page and field", () => {
  const node = Markdoc.parse("---\ntitle: 42\n---\nText");
  assert.throws(() => readFrontmatter(node, article.filename), /index\.md.*\/title/);
});

test("a scalar frontmatter value cannot masquerade as an empty page header", () => {
  const node = Markdoc.parse("---\nfalse\n---\nText");
  assert.throws(() => readFrontmatter(node, article.filename), /must be object/);
});

test("Markdoc variables use the same frontmatter schema and require a filename", () => {
  const variables = readVariables(article);
  assert.equal(variables.frontmatter.title, "Article");
  assert.throws(
    () => readVariables({ ...article, frontmatter: { layout: 1 } }),
    /\/frontmatter\/layout/,
  );
  const { filename, ...incomplete } = article;
  assert.throws(() => readVariables(incomplete), /\/filename: is required/);
  assert.throws(() => readVariables({ ...article, typo: true }), /\/typo: is not allowed/);
});

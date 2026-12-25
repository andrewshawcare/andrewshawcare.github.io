import type Markdoc from "@markdoc/markdoc";
import { load } from "js-yaml";
import { compile, type Output } from "schema-once";
import frontmatter from "./schemas/frontmatter.schema.json" with { type: "json" };
import variables from "./schemas/variables.schema.json" with { type: "json" };

const checkFrontmatter = compile(frontmatter);
const checkVariables = compile(variables, { schemas: [frontmatter] });

export type Variables = Output<typeof variables>;

export function readFrontmatter(node: Markdoc.Node, filename: string) {
  const data = load(node.attributes.frontmatter ?? "", { filename });
  const result = checkFrontmatter(data === undefined ? {} : data);
  if (!result.ok) {
    throw new Error(`Invalid frontmatter in ${filename}: ${JSON.stringify(result.errors)}`);
  }
  return result.value;
}

export function readVariables(input: unknown) {
  const result = checkVariables(input);
  if (!result.ok) {
    throw new Error(`Invalid Markdoc variables: ${JSON.stringify(result.errors)}`);
  }
  return result.value;
}

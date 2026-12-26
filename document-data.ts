import type Markdoc from "@markdoc/markdoc";
import { load } from "js-yaml";
import { compile, type Output, type Validator } from "schema-once";
import frontmatter from "./schemas/frontmatter.schema.json" with { type: "json" };
import variables from "./schemas/variables.schema.json" with { type: "json" };

const checkFrontmatter = compile(frontmatter);
const checkVariables = compile(variables, { schemas: [frontmatter] });

export type Variables = Output<typeof variables>;

function validate<T>(check: Validator<T>, input: unknown, label: string) {
  const result = check(input);
  if (result.issues) {
    const errors = result.issues.map(({ path, message }) => `/${path?.join("/") ?? ""}: ${message}`);
    throw new Error(`Invalid ${label}: ${errors.join(", ")}`);
  }
  return result.value;
}

export function readFrontmatter(node: Markdoc.Node, filename: string) {
  const data = load(node.attributes.frontmatter ?? "", { filename });
  return validate(checkFrontmatter, data === undefined ? {} : data, `frontmatter in ${filename}`);
}

export function readVariables(input: unknown) {
  return validate(checkVariables, input, "Markdoc variables");
}

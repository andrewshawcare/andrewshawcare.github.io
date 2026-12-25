import Path from "node:path";

import { compileStaticAssets } from "./compile-static-assets.ts";
import { compileMarkdocDocuments } from "./compile-markdoc-documents.ts";
import { TransformProcessor } from "../middleware/transform-processor.ts";
import type { Tag } from "@markdoc/markdoc";
import isRelativeUrl from "is-relative-url";
import { FilterProcessor } from "../middleware/filter-processor.ts";
import { SequentialProcessor } from "../middleware/sequential-processor.ts";

const destinationDirectory = Path.resolve("dist");
const contentDirectory = Path.resolve("content");

await compileStaticAssets({
  destinationDirectory,
  sourceGlobs: [
    {
      pattern: "**/*",
      options: { cwd: "static" },
    },
    {
      pattern: "**/*.png",
      options: { cwd: "content" },
    },
  ],
});

await compileMarkdocDocuments({
  destinationDirectory,
  contentDirectory,
  sourceGlobs: [
    {
      pattern: "**/*.md",
      options: { cwd: "content" },
    },
  ],
  layoutGlobs: [
    {
      pattern: "**/*.md",
      options: { cwd: "templates/layouts" },
    },
  ],
  partialGlobs: [
    {
      pattern: "**/*.md",
      options: { cwd: "templates/partials" },
    },
  ],
  defaultLayout: "default",
  renderMiddleware: [
    new SequentialProcessor<Tag>({
      modules: [
        new FilterProcessor<Tag>({
          predicate: (tag) => tag.name === "a",
        }),
        new TransformProcessor<Tag, any>({
          selector: (tag) => tag.attributes,
          transform: (attributes) => {
            if (
              typeof attributes.href === "string" &&
              isRelativeUrl(attributes.href) &&
              attributes.href.includes(".md")
            ) {
              attributes.href = attributes.href.replace(".md", ".html");
            }

            return attributes;
          },
        }),
      ],
    }),
  ],
});

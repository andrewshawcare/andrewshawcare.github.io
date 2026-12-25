import Path from "node:path";
import FileSystem from "node:fs";
import Markdoc, { type Tag } from "@markdoc/markdoc";
import { Parser } from "htmlparser2";
import { globSync } from "glob";
import markdocConfig from "../markdoc-config.ts";
import { readFrontmatter, type Variables } from "../document-data.ts";
import type { Processor } from "../middleware/processor.ts";
import { transformPath } from "./transform-path.ts";
import Token from "markdown-it/lib/token.mjs";

function transformNativeHtmlTagsIntoMarkdocHtmlTags(tokens: Token[]) {
  const processedTokens: Token[] = [];

  const parser = new Parser({
    onopentag(name, attribs) {
      const token = new Token("tag_open", "", 1);
      token.meta = {
        tag: "html-tag",
        attributes: [
          { type: "attribute", name: "name", value: name },
          { type: "attribute", name: "attrs", value: attribs },
        ],
      };
      processedTokens.push(token);
    },

    ontext(content) {
      if (content.trim()) {
        const token = new Token("text", "", 0);
        token.content = content;
        processedTokens.push(token);
      }
    },

    onclosetag() {
      const token = new Token("tag_close", "", -1);
      token.meta = { tag: "html-tag" };
      processedTokens.push(token);
    },
  });

  for (const token of tokens) {
    if (token.type.startsWith("html")) {
      parser.write(token.content);
      continue;
    }

    if (token.type === "inline") {
      token.children = transformNativeHtmlTagsIntoMarkdocHtmlTags(
        token.children || [],
      );
    }

    processedTokens.push(token);
  }

  return processedTokens;
}

function readTemplates(globs: Glob[], key: "name" | "base") {
  const templates: Record<string, Markdoc.Node> = Object.create(null);
  const tokenizer = new Markdoc.Tokenizer({ html: true });

  for (const { pattern, options } of globs) {
    const directory = options.cwd?.toString() ?? "";
    for (const file of globSync(pattern, options).map(String)) {
      const path = Path.resolve(directory, file);
      const tokens = tokenizer.tokenize(FileSystem.readFileSync(path, "utf8"));
      const transformed = transformNativeHtmlTagsIntoMarkdocHtmlTags(tokens);
      const [node] = Markdoc.parse(transformed).children;
      if (node) templates[Path.parse(file)[key]] = node;
    }
  }
  return templates;
}

const ensureDirectoryExists = (directory: string) => {
  if (directory.length > 0) {
    FileSystem.mkdirSync(directory, { recursive: true });
  }
};

const walkTag = async function* (
  tag: Markdoc.Tag,
): AsyncGenerator<Markdoc.Tag> {
  for (const childTag of await tag.children) {
    if (Markdoc.Tag.isTag(childTag)) {
      yield childTag;
      yield* walkTag(childTag);
    }
  }
};

type GlobParameters = Parameters<typeof globSync>;
type Glob = {
  pattern: GlobParameters[0];
  options: GlobParameters[1];
};

export const compileMarkdocDocuments = async ({
  destinationDirectory,
  contentDirectory,
  sourceGlobs,
  layoutGlobs,
  partialGlobs,
  defaultLayout,
  renderMiddleware,
}: {
  destinationDirectory: string;
  contentDirectory: string;
  sourceGlobs: Glob[];
  layoutGlobs: Glob[];
  partialGlobs: Glob[];
  defaultLayout: string;
  renderMiddleware: Processor<Tag>[];
}) => {
  const layouts = readTemplates(layoutGlobs, "name");
  const partials = readTemplates(partialGlobs, "base");

  for await (const { pattern, options } of sourceGlobs) {
    const sourceDirectory = options.cwd?.toString() || "";

    const relativePaths = await globSync(pattern, options).map(String);

    for await (const relativePath of relativePaths) {
      const sourcePath = Path.parse(
        Path.resolve(sourceDirectory, relativePath),
      );
      const destinationPath = Path.parse(
        Path.resolve(
          destinationDirectory,
          transformPath({ path: relativePath, transform: { ext: ".html" } }),
        ),
      );
      const content = FileSystem.readFileSync(Path.format(sourcePath), {
        encoding: "utf8",
      });
      const node = Markdoc.parse(content);

      const frontmatter = readFrontmatter(node, relativePath);

      const variables: Variables = {
        frontmatter,
        sourceDirectory: sourcePath.dir,
        destinationDirectory: destinationPath.dir,
        contentDirectory,
        filename: sourcePath.base,
      };

      ensureDirectoryExists(destinationPath.dir);

      const renderableTreeNode = await Markdoc.transform(node, {
        ...markdocConfig,
        variables,
      });

      if (Markdoc.Tag.isTag(renderableTreeNode)) {
        for await (const tag of walkTag(renderableTreeNode)) {
          for await (const renderMiddlewareModule of renderMiddleware) {
            await renderMiddlewareModule.process(tag);
          }
        }
      }

      const layout = frontmatter.layout || defaultLayout;
      const layoutNode = layouts[layout];
      if (!layoutNode) {
        throw new Error(`Unknown layout "${layout}" in ${relativePath}`);
      }

      const layoutRenderableTreeNode = await Markdoc.transform(layoutNode, {
        ...markdocConfig,
        variables: { ...variables, content: renderableTreeNode },
        partials,
      });

      // Hack, brittle, not good. Figure out why this works and never do it again.
      if (Markdoc.Tag.isTag(layoutRenderableTreeNode)) {
        layoutRenderableTreeNode.children =
          await layoutRenderableTreeNode.children;
        for await (const childTag of walkTag(layoutRenderableTreeNode)) {
          if (childTag.children instanceof Promise) {
            childTag.children = await childTag.children;
          }
        }
      }

      const renderedContent = Markdoc.renderers.html(layoutRenderableTreeNode);

      FileSystem.writeFileSync(Path.format(destinationPath), renderedContent);
    }
  }
};

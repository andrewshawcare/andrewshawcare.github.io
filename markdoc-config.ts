import type { Config } from "@markdoc/markdoc";
import HeadingNode from "./nodes/heading/schema.ts";
import DiagramTag from "./tags/diagram/schema.ts";
import TableOfContentsTag from "./tags/table-of-contents/schema.ts";
import HtmlTagTag from "./tags/html-tag/schema.ts";
import BreadCrumbNavigationTag from "./tags/breadcrumb-navigation/schema.ts";
import DialogueTag from "./tags/dialogue/schema.ts";
import LineTag from "./tags/line/schema.ts";

const config: Config = {
  nodes: {
    heading: HeadingNode,
  },
  tags: {
    diagram: DiagramTag,
    "table-of-contents": TableOfContentsTag,
    "html-tag": HtmlTagTag,
    "breadcrumb-navigation": BreadCrumbNavigationTag,
    dialogue: DialogueTag,
    line: LineTag,
  },
};

export default config;

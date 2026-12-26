import { defineServerEntry } from "nitro";

import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
// @ts-ignore
import remarkWikiLink from "@flowershow/remark-wiki-link";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeStringify from "rehype-stringify";
import rehypePrism from "rehype-prism-plus";
import rehypeMathJax from "rehype-mathjax/svg";
import {
  LAST_FETCH_KEY,
  pathToUrl,
  renderRequestSchema,
} from "../shared/types";
import { type Heading, type Link, type Root } from "mdast";
import { visit } from "unist-util-visit";

export default defineServerEntry({
  port: 3001,
  
  async fetch(request) {
    const json = await request.json();
    const parse = renderRequestSchema.safeParse(json);
    if (!parse.success) {
      return new Response(JSON.stringify({ error: parse.error }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const { markdown, title, secret } = parse.data;
    if (process.env.SECRET && process.env.SECRET !== secret) {
      console.error("Unauthorized request to render server with secret:", secret);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    const html = await renderMarkdownToHtml(markdown, title);

    return new Response(JSON.stringify({  html }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
});

async function renderMarkdownToHtml(markdown: string, title: string): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(addTitle, { title })
    .use(remarkGfm)
    .use(remarkWikiLink)
    .use(fixLinks)
    .use(remarkMath)
    .use(breakText)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeAutolinkHeadings, { behavior: "append" })
    .use(rehypeMathJax, { svg: { fontCache: "local" } })
    .use(rehypePrism, { ignoreMissing: true })
    .use(rehypeStringify)
    .process(markdown);

  return String(file);
}

function addTitle(opts?: { title?: string }): (tree: Root) => void {
  const title = (opts || {}).title;
  return (root) => {
    if (!title) return;
    const children = root.children;
    const replacement: Heading = {
      type: "heading",
      depth: 1,
      children: [{ type: "text", value: title }],
      data: {
        hProperties: {
          class: "title-heading",
        },
      },
    };
    children.unshift(replacement);
  };
}

function fixLinks(): (tree: Root) => void {
  return (root) => {
    visit(root, "wikiLink", (node: Link) => {
      if (node.data && node.data.hProperties) {
        const href = node.data.hProperties.href;
        if (typeof href === "string") {
          node.data.hProperties.href = pathToUrl(href);
        }
      }
    });
    visit(root, "link", (node: Link) => {
      if (!node.url.match(/[*"<>:|?]/)) {
        // invalid in file names, excluding /
        node.url = pathToUrl(decodeURIComponent(node.url));
      }
    });
  };
}

function breakText(): (tree: Root) => void {
  return (root) => {
    visit(root, "text", (node, index, parent) => {
      if (node.value.includes("\n")) {
        const parts = node.value.split("\n");
        const newNodes = [];
        for (let i = 0; i < parts.length; i++) {
          newNodes.push({ type: "text", value: parts[i] });
          if (i < parts.length - 1) {
            newNodes.push({ type: "break" });
          }
        }
        // @ts-expect-error thinks only the math extension is valid and ignores the default mdast types
        parent!.children.splice(index!, 1, ...newNodes);
      }
    });
  };
}

"use client";

import { useMemo } from "react";

/**
 * Small, safe Markdown renderer for the page-help articles.
 * Supported: #, ##, ### headings, paragraphs, - and 1. lists,
 * **bold**, *italic*, `code`, and [text](https://...) links.
 * All HTML in the source is escaped first, so article files can
 * never inject markup into the page.
 *
 * An in-app link (a path such as /app/classes) is marked with
 * data-help-link so the caller can route it inside the app instead
 * of opening a new tab. External links open in a new tab.
 */
export function MarkdownText({ markdown }: { markdown: string }) {
  const html = useMemo(() => renderMarkdown(markdown), [markdown]);

  return (
    <div
      className="space-y-4 text-[15px] leading-relaxed text-ink [&_a]:font-semibold [&_a]:text-brand [&_a]:underline [&_code]:rounded [&_code]:bg-alt [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[13px] [&_h2]:text-lg [&_h2]:font-bold [&_h2]:pt-2 [&_h3]:text-base [&_h3]:font-bold [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc"
      // The HTML was built by renderMarkdown from escaped text only.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g,
    (_match, label: string, href: string) =>
      href.startsWith("/")
        ? `<a href="${href}" data-help-link="1">${label}</a>`
        : `<a href="${href}" target="_blank" rel="noreferrer noopener">${label}</a>`,
  );
  return out;
}

function renderMarkdown(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  function flushParagraph() {
    if (paragraph.length > 0) {
      blocks.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  }

  function flushList() {
    if (list) {
      const tag = list.ordered ? "ol" : "ul";
      const items = list.items.map((item) => `<li>${inline(item)}</li>`).join("");
      blocks.push(`<${tag}>${items}</${tag}>`);
      list = null;
    }
  }

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1]!.length;
      blocks.push(`<h${level}>${inline(heading[2]!)}</h${level}>`);
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]!);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();

  return blocks.join("\n");
}

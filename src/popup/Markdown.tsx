import React from "react";

type Props = { content: string };

export function Markdown({ content }: Props) {
  const html = renderMarkdown(content);
  return <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />;
}

function renderMarkdown(text: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let inCodeBlock = false;
  let codeBuf: string[] = [];
  let codeLang = "";
  let inList = false;

  function flushList() {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  }

  function flushParagraph(paragraphLines: string[]) {
    if (paragraphLines.length === 0) return;
    out.push("<p>" + inlineFormat(paragraphLines.join(" ")) + "</p>");
  }

  function flushCodeBlock() {
    const cls = codeLang ? ' class="language-' + escapeAttr(codeLang) + '"' : "";
    out.push("<pre><code" + cls + ">" + escapeHtml(codeBuf.join("\n")) + "</code></pre>");
    codeBuf = [];
    codeLang = "";
  }

  const para: string[] = [];

  function flushPara() {
    flushList();
    flushParagraph(para);
    para.length = 0;
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (trimmed.startsWith("```")) {
      if (inCodeBlock) {
        flushCodeBlock();
        inCodeBlock = false;
      } else {
        flushPara();
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuf.push(raw);
      continue;
    }

    if (trimmed.startsWith("### ")) {
      flushPara();
      out.push("<h3>" + inlineFormat(trimmed.slice(4)) + "</h3>");
      continue;
    }

    if (trimmed.startsWith("#### ")) {
      flushPara();
      out.push("<h4>" + inlineFormat(trimmed.slice(5)) + "</h4>");
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      if (!inList) {
        flushParagraph(para);
        para.length = 0;
        out.push("<ul>");
        inList = true;
      }
      out.push("<li>" + inlineFormat(trimmed.slice(2)) + "</li>");
      continue;
    }

    if (trimmed === "") {
      flushPara();
      continue;
    }

    // Regular paragraph line
    if (inList) {
      flushList();
    }
    para.push(trimmed);
  }

  flushPara();
  if (inCodeBlock) flushCodeBlock();

  return out.join("\n");
}

function inlineFormat(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return s.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

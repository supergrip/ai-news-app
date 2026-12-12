import { describe, expect, it } from "vitest";
import { stripHtml, truncate } from "@/lib/text";

describe("stripHtml", () => {
  it("removes tags, decodes entities and collapses whitespace", () => {
    expect(stripHtml("<p>A &amp; B</p>\n<br/>C")).toBe("A & B C");
  });

  it("decodes numeric and common named entities", () => {
    expect(stripHtml("It&#8217;s &quot;AI&quot;&nbsp;&#x2014; &lt;fast&gt;")).toBe("It’s \"AI\" — <fast>");
  });

  it("drops script and style contents", () => {
    expect(stripHtml("<style>p{color:red}</style>Hi<script>alert(1)</script>!")).toBe("Hi !");
  });
});

describe("truncate", () => {
  it("keeps short text as is", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });

  it("cuts long text and appends an ellipsis within the limit", () => {
    expect(truncate("abcdefghij", 5)).toBe("abcd…");
  });
});

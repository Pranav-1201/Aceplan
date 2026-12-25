import { describe, expect, it } from "vitest";
import { noteDocument } from "./noteDocument";

describe("noteDocument", () => {
  it("shows a title with special characters as text", () => {
    const page = new DOMParser().parseFromString(noteDocument('x < y & "z" <b>bold</b>', "<p>Body</p>"), "text/html");
    expect(page.querySelector("h1")!.textContent).toBe('x < y & "z" <b>bold</b>');
    expect(page.querySelector("h1")!.children).toHaveLength(0);
    expect(page.title).toBe('x < y & "z" <b>bold</b>');
    expect(page.querySelector("p")!.textContent).toBe("Body");
  });
});

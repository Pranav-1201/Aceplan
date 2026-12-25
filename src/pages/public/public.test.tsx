import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Index from "@/pages/Index";
import { storedDataList } from "@/lib/storedData";
import { samplePlan } from "@/lib/sampleSemester";
import Privacy from "./Privacy";

const show = (page: JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);

describe("privacy page", () => {
  it("names everything the database stores", () => {
    show(<Privacy />);
    for (const { title, holds } of storedDataList()) {
      expect(holds.length, title).toBeGreaterThan(0);
      expect(screen.getByText(title, { selector: "dt" }).nextElementSibling).toHaveTextContent(holds.join(", "));
    }
  });

  // Phone numbers and the like must never slip in unnoticed as "only connects rows".
  it("shows the fields that say something about a person", () => {
    const all = storedDataList().flatMap(({ holds }) => holds);
    for (const field of ["email address", "name", "birthday", "school or college", "score", "your answers"]) expect(all).toContain(field);
  });
});

describe("start page", () => {
  it("lets a visitor change the free hours, and says when it does not fit", () => {
    show(<Index />);
    expect(screen.getByText("Everything fits before its exam.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "1" }));
    const short = samplePlan("2026-12-24", 1).short;
    if (short.length > 0) expect(screen.getByText(/Not everything fits/)).toBeInTheDocument();
  });

  it("leads to the other public pages", () => {
    show(<Index />);
    for (const [name, to] of [["About", "/about"], ["Contact", "/contact"], ["Privacy", "/privacy"], ["Terms", "/terms"]]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", to);
    }
  });
});

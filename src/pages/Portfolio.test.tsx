import { expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithStore } from "@/test/renderWithStore";
import Portfolio from "./Portfolio";

const profile = { id: "u1", email: "private@example.test", birthday: "2005-04-03", grading_scale: "ten" };

it("shows only what the student filled in", async () => {
  renderWithStore(<Portfolio />, {
    profiles: [{ ...profile, full_name: "Ada Sample" }],
    terms: [{ id: "t1", name: "Semester 1", position: 1, gpa: 8 }, { id: "t2", name: "Semester 2", position: 2 }],
    qualifications: [{ id: "q1", title: "Class 12", position: 1 }],
  });
  const sheet = await screen.findByRole("article");
  expect(sheet).toHaveTextContent(/^Ada SampleGradesSemester 18\.00EducationClass 12$/);
  expect(document.body).not.toHaveTextContent(/private@|2005/);
});

it("says where to begin when there is nothing yet", async () => {
  renderWithStore(<Portfolio />, { profiles: [profile] });
  expect(await screen.findByRole("link", { name: "Fill in your profile" })).toHaveAttribute("href", "/profile");
  expect(screen.queryByRole("article")).toBeNull();
});

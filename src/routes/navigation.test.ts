import { describe, expect, it } from "vitest";
import { navItems } from "./navigation";
import type { Role } from "../types/domain";

function visibleFor(role: Role) {
  return navItems.filter((item) => item.roles.includes(role)).map((item) => item.path);
}

describe("role navigation", () => {
  it("limits cashiers to cashier-safe modules", () => {
    expect(visibleFor("cashier")).toEqual(["/pos", "/sales", "/customers"]);
  });

  it("allows managers into operational management modules but not admin controls", () => {
    expect(visibleFor("manager")).toEqual([
      "/dashboard",
      "/pos",
      "/sales",
      "/customers",
      "/services",
      "/inventory",
      "/approvals",
      "/reports",
      "/activity",
      "/payments",
    ]);
  });

  it("allows admins into control modules", () => {
    expect(visibleFor("admin")).toEqual(expect.arrayContaining(["/settings", "/backups", "/users"]));
  });
});

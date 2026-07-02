import { describe, expect, it } from "vitest";
import { navItems } from "./navigation";
import type { Role } from "../types/domain";

function visibleFor(role: Role) {
  return navItems.filter((item) => item.roles.includes(role)).map((item) => item.path);
}

describe("role navigation", () => {
  it("limits cashiers to cashier-safe modules", () => {
    expect(visibleFor("cashier")).toEqual(expect.arrayContaining(["/pos", "/sales", "/customers"]));
    expect(visibleFor("cashier")).not.toContain("/settings");
    expect(visibleFor("cashier")).not.toContain("/inventory");
  });

  it("allows admins into control modules", () => {
    expect(visibleFor("admin")).toEqual(expect.arrayContaining(["/settings", "/backups", "/users"]));
  });
});

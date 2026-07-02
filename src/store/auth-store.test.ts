import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "./auth-store";
import type { User } from "../types/domain";

const user: User = {
  id: 1,
  username: "cashier",
  email: "",
  first_name: "Cash",
  last_name: "Desk",
  role: "cashier",
  is_active: true,
  is_locked: false,
};

describe("auth store", () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession();
  });

  it("stores and clears JWT session data", () => {
    useAuthStore.getState().setSession({ access: "access-token", refresh: "refresh-token", user });
    expect(useAuthStore.getState().accessToken).toBe("access-token");
    expect(useAuthStore.getState().refreshToken).toBe("refresh-token");
    expect(useAuthStore.getState().user?.role).toBe("cashier");

    useAuthStore.getState().clearSession();
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });
});

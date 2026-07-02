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

const manager: User = {
  ...user,
  id: 2,
  username: "manager",
  first_name: "Manager",
  role: "manager",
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

  it("replaces the previous user when a new session is set", () => {
    useAuthStore.getState().setSession({ access: "manager-token", refresh: "manager-refresh", user: manager });
    useAuthStore.getState().setSession({ access: "cashier-token", refresh: "cashier-refresh", user });

    expect(useAuthStore.getState().accessToken).toBe("cashier-token");
    expect(useAuthStore.getState().refreshToken).toBe("cashier-refresh");
    expect(useAuthStore.getState().user?.username).toBe("cashier");
    expect(useAuthStore.getState().user?.role).toBe("cashier");
  });
});

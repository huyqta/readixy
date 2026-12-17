import { describe, expect, it } from "vitest";
import { signUserToken, verifyUserToken } from "./auth";

describe("auth token", () => {
  const secret = "test-secret-key-123";
  const user = { id: "google-123", email: "user@example.com", name: "Huy", avatarUrl: "https://example.com/a.png" };

  it("ký và xác thực token hợp lệ", async () => {
    const token = await signUserToken(user, secret, 1_000_000);
    expect(await verifyUserToken(token, secret, 1_000_100)).toEqual(user);
  });

  it("từ chối token sai chữ ký hoặc hết hạn", async () => {
    const token = await signUserToken(user, secret, 1_000_000);
    expect(await verifyUserToken(token, "wrong-secret", 1_000_100)).toBeNull();
    expect(await verifyUserToken(token, secret, 1_000_000 + 31 * 24 * 3600)).toBeNull();
    expect(await verifyUserToken("invalid", secret)).toBeNull();
  });
});

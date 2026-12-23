import { QueryClient } from "@tanstack/react-query";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it } from "vitest";
import { forgetDataOnAccountChange } from "./accountCache";

const session = (id: string) => ({ user: { id } }) as Session;

describe("forgetDataOnAccountChange", () => {
  let client: QueryClient;
  let send: (event: AuthChangeEvent, session: Session | null) => void;
  const cached = () => client.getQueryData(["statistics"]);

  beforeEach(() => {
    client = new QueryClient();
    forgetDataOnAccountChange(client, { onAuthStateChange: (callback) => (send = callback) });
    send("INITIAL_SESSION", session("a"));
    client.setQueryData(["statistics"], "data of a");
  });

  it("forgets on signing out", () => {
    send("SIGNED_OUT", null);
    expect(cached()).toBeUndefined();
  });

  it("forgets when another account signs in without a sign-out in between", () => {
    send("SIGNED_IN", session("b"));
    expect(cached()).toBeUndefined();
  });

  it("keeps the data when the same account is confirmed again", () => {
    send("SIGNED_IN", session("a"));
    send("TOKEN_REFRESHED", session("a"));
    expect(cached()).toBe("data of a");
  });
});

// @vitest-environment node
import { afterAll, describe, expect, test, vi } from "vitest";
import { hasTestDb, TOBI } from "../db/test-db";
import { testAuth } from "./helpers";
import { checkAccess, unlockWithPin, type Access } from "@/lib/auth/access";
import { handleGetPerson } from "@/lib/api/people";
import { hashPin, LOCK_AFTER_MS, MAX_PIN_FAILURES, msUntilLock, pinMatches, pinSchema } from "@/lib/auth/pin";
import { can } from "@/lib/auth/roles";
import { itemsFor } from "@/components/nav-items";
import { getPersonProfile, NotAllowedError } from "@/lib/db/people";

// The app's own database and sign-in use the real branch. These tests pass the test branch in.
vi.mock("@/lib/db/client", () => ({ db: {} }));
vi.mock("@/lib/auth/auth", () => ({ auth: {} }));

const PIN = "482915";

describe("PIN rules", () => {
  test("only 6 numbers that are not easy to guess", () => {
    for (const bad of ["12345", "1234567", "abcdef", "111111", "123456", "654321", "000000"]) {
      expect(pinSchema.safeParse(bad).success).toBe(false);
    }
    expect(pinSchema.safeParse(PIN).success).toBe(true);
  });

  test("only a hash is stored, and it checks the right PIN", async () => {
    const hash = await hashPin(PIN);
    expect(hash).not.toContain(PIN);
    expect(await pinMatches(hash, PIN)).toBe(true);
    expect(await pinMatches(hash, "482916")).toBe(false);
  });

  test("locks after 10 minutes without use", () => {
    const now = new Date("2027-01-11T10:00:00Z");
    expect(msUntilLock(new Date(now.getTime() - 9 * 60 * 1000), now)).toBeGreaterThan(0);
    expect(msUntilLock(new Date(now.getTime() - LOCK_AFTER_MS), now)).toBeLessThanOrEqual(0);
  });
});

describe("roles follow docs/flow.md", () => {
  test("the nurse may do everything, the head reads summary reports only", () => {
    expect(can("nurse", "logAndEditVisits")).toBe(true);
    expect(can("nurse", "seeHealthProfiles")).toBe(true);
    expect(can("nurse", "inviteUsers")).toBe(true);
    expect(can("head", "seeSummaryReports")).toBe(true);
    expect(can("head", "logAndEditVisits")).toBe(false);
    expect(can("head", "seeHealthProfiles")).toBe(false);
    expect(can("head", "inviteUsers")).toBe(false);
  });

  test("the head's menu has no People or New visit", () => {
    expect(itemsFor("head").map((i) => i.label)).toEqual(["Today", "Reports", "More"]);
    expect(itemsFor("nurse").map((i) => i.label)).toEqual(["Today", "People", "New visit", "Reports", "More"]);
  });
});

describe.skipIf(!hasTestDb)("PIN lock and roles on the server (test branch)", () => {
  const t = testAuth();
  const deps = { auth: t.auth, db: t.db };
  afterAll(() => t.close());

  const headersFor = (cookie?: string) => new Headers(cookie ? { cookie } : {});
  const access = (cookie?: string) => checkAccess(headersFor(cookie), deps);
  const sessionFor = async (authUserId: string) =>
    (await t.pool.query("select id, pin_failures from auth_sessions where user_id = $1", [authUserId])).rows;
  const ageSession = (authUserId: string, minutes: number) =>
    t.pool.query("update auth_sessions set last_active_at = now() - make_interval(mins => $2) where user_id = $1", [
      authUserId,
      minutes,
    ]);
  const getPerson = (cookie?: string) =>
    handleGetPerson(new Request(`http://localhost:3000/api/people/${TOBI}`, { headers: headersFor(cookie) }), TOBI, deps);

  test("first sign-in asks for a PIN before anything else", async () => {
    const nurse = await t.makeUser("nurse");
    expect((await access(await t.signIn(nurse.email, nurse.password))).status).toBe("needs-pin");
  });

  test("with a PIN and recent use, the app is open", async () => {
    const nurse = await t.makeUser("nurse", { pin: PIN });
    const result = await access(await t.signIn(nurse.email, nurse.password));
    expect(result.status).toBe("ok");
    if (result.status === "ok") expect(result.lockInMs).toBeGreaterThan(LOCK_AFTER_MS - 60_000);
  });

  test("after 10 minutes the server says locked, and asking again does not unlock it", async () => {
    const nurse = await t.makeUser("nurse", { pin: PIN });
    const cookie = await t.signIn(nurse.email, nurse.password);
    await ageSession(nurse.authUserId, 11);
    expect((await access(cookie)).status).toBe("locked");
    // A refresh is just another request: still locked.
    expect((await access(cookie)).status).toBe("locked");
  });

  test("the right PIN unlocks and clears the wrong-PIN count", async () => {
    const nurse = await t.makeUser("nurse", { pin: PIN });
    const cookie = await t.signIn(nurse.email, nurse.password);
    await ageSession(nurse.authUserId, 11);
    const locked = (await access(cookie)) as Extract<Access, { status: "locked" }>;

    expect(await unlockWithPin(locked, "111222", deps)).toEqual({ ok: false, triesLeft: MAX_PIN_FAILURES - 1 });
    expect((await unlockWithPin(locked, PIN, deps)).ok).toBe(true);
    expect((await sessionFor(nurse.authUserId))[0].pin_failures).toBe(0);
    expect((await access(cookie)).status).toBe("ok");
  });

  test("five wrong PINs sign out this device only", async () => {
    const nurse = await t.makeUser("nurse", { pin: PIN });
    const phone = await t.signIn(nurse.email, nurse.password);
    const computer = await t.signIn(nurse.email, nurse.password);
    const phoneAccess = (await access(phone)) as Extract<Access, { status: "ok" }>;

    for (let i = 1; i < MAX_PIN_FAILURES; i++) {
      expect(await unlockWithPin(phoneAccess, "111222", deps)).toEqual({ ok: false, triesLeft: MAX_PIN_FAILURES - i });
    }
    expect(await unlockWithPin(phoneAccess, "111222", deps)).toEqual({ ok: false, signedOut: true });

    expect((await access(phone)).status).toBe("signed-out");
    expect((await access(computer)).status).toBe("ok");
    expect(await sessionFor(nurse.authUserId)).toHaveLength(1);
  });

  test("the PIN never reaches the history", async () => {
    const nurse = await t.makeUser("nurse", { pin: PIN });
    const { rows } = await t.pool.query(
      "select count(*)::int as n from audit_log where row_id = $1 and (new_row ? 'pin_hash' or new_row::text like $2)",
      [nurse.appUserId, `%${PIN}%`],
    );
    expect(rows[0].n).toBe(0);
  });

  describe("health profiles are for the nurse only", () => {
    test("calling the API without signing in: 401", async () => {
      expect((await getPerson()).status).toBe(401);
    });

    test("calling the API as the head: 403, and no health details in the answer", async () => {
      const head = await t.makeUser("head", { pin: PIN });
      const res = await getPerson(await t.signIn(head.email, head.password));
      expect(res.status).toBe(403);
      expect(JSON.stringify(await res.json())).not.toContain("Milk");
    });

    test("calling the API while locked or before setting a PIN: 423", async () => {
      const locked = await t.makeUser("nurse", { pin: PIN });
      const lockedCookie = await t.signIn(locked.email, locked.password);
      await ageSession(locked.authUserId, 11);
      expect((await getPerson(lockedCookie)).status).toBe(423);

      const noPin = await t.makeUser("nurse");
      expect((await getPerson(await t.signIn(noPin.email, noPin.password))).status).toBe(423);
    });

    test("the nurse gets the profile", async () => {
      const nurse = await t.makeUser("nurse", { pin: PIN });
      const res = await getPerson(await t.signIn(nurse.email, nurse.password));
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ fullName: "Tobi Sample", allergyStatus: "listed", allergies: [{ substance: "Milk" }] });
    });

    test("the data layer itself refuses the head, so a page typed by address cannot load it", async () => {
      const head = { id: "00000000-0000-0000-0000-000000000002", name: "Test Head", email: "h@example.com", role: "head" as const };
      await expect(getPersonProfile(head, TOBI, t.db)).rejects.toBeInstanceOf(NotAllowedError);
    });
  });
});

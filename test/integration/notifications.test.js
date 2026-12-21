import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

async function seedNotification(userId, overrides = {}) {
  return await testDb.notification.create({
    data: {
      userId,
      title: overrides.title ?? "Test Notification",
      message: overrides.message ?? "This is a test message.",
      type: overrides.type ?? "SYSTEM",
      priority: overrides.priority ?? "LOW",
      status: overrides.status ?? "PENDING",
      isRead: overrides.isRead ?? false,
    },
  });
}

describe("Notifications (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("lists a user's notifications", async () => {
    const { user, token } = await createDonor({ email: "notif-a@example.com" });
    const { user: otherUser } = await createDonor({ email: "notif-b@example.com" });

    await seedNotification(user.id, { title: "One" });
    await seedNotification(user.id, { title: "Two" });
    await seedNotification(otherUser.id, { title: "Other user's" });

    const res = await request(app)
      .get("/api/v1/notification")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.status).toBe("success");
    // Seeded 2 notifications for `user` and 1 for `otherUser`; the API must
    // return only `user`'s 2 notifications (proving userId filtering works).
    expect(res.body.data.length).toBe(2);
    expect(
      res.body.data.every((n) => ["One", "Two"].includes(n.title)),
    ).toBe(true);

    // Direct DB confirmation that filtering is by userId.
    const inDb = await testDb.notification.findMany({
      where: { userId: user.id },
    });
    expect(inDb.length).toBe(2);
    expect(inDb.every((n) => n.userId === user.id)).toBe(true);
  });

  it("marks a single notification as read", async () => {
    const { user, token } = await createDonor({ email: "notif-read@example.com" });

    const n = await seedNotification(user.id, { isRead: false });

    await request(app)
      .patch(`/api/v1/notification/${n.id}/read`)
      .set(authHeader(token))
      .expect(200);

    const updated = await testDb.notification.findUnique({ where: { id: n.id } });
    expect(updated.isRead).toBe(true);
  });

  it("rejects marking another user's notification as read", async () => {
    const { user, token } = await createDonor({ email: "notif-own@example.com" });
    const { user: otherUser } = await createDonor({ email: "notif-other@example.com" });

    const n = await seedNotification(otherUser.id, { title: "Owned by other" });

    await request(app)
      .patch(`/api/v1/notification/${n.id}/read`)
      .set(authHeader(token))
      .expect(403);
  });

  it("marks all notifications as read", async () => {
    const { user, token } = await createDonor({ email: "notif-all@example.com" });

    await seedNotification(user.id, { isRead: false });
    await seedNotification(user.id, { isRead: false });

    await request(app)
      .patch("/api/v1/notification/read-all")
      .set(authHeader(token))
      .expect(200);

    const unread = await testDb.notification.count({ where: { userId: user.id, isRead: false } });
    expect(unread).toBe(0);
  });

  it("deletes a notification", async () => {
    const { user, token } = await createDonor({ email: "notif-del@example.com" });

    const n = await seedNotification(user.id, { title: "To delete" });

    await request(app)
      .delete(`/api/v1/notification/${n.id}`)
      .set(authHeader(token))
      .expect(200);

    const deleted = await testDb.notification.findUnique({ where: { id: n.id } });
    expect(deleted).toBeNull();
  });

  it("rejects deleting another user's notification", async () => {
    const { user, token } = await createDonor({ email: "notif-delown@example.com" });
    const { user: otherUser } = await createDonor({ email: "notif-delother@example.com" });

    const n = await seedNotification(otherUser.id);

    await request(app)
      .delete(`/api/v1/notification/${n.id}`)
      .set(authHeader(token))
      .expect(403);
  });
});

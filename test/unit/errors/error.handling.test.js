import { describe, it, expect, vi, beforeEach } from "vitest";

const loggerMock = { warn: vi.fn(), error: vi.fn() };
vi.mock("@/utils/logger.js", () => ({ logger: loggerMock }));

const { default: AppError } = await import("@/utils/appError.js");
const { errorHandler } = await import("@/middleware/errorHandler.js");

function makeRes() {
  return {
    locals: { requestId: "req-1" },
    statusCode: 0,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

const req = { method: "GET", originalUrl: "/api/v1/test" };
const next = vi.fn();

describe("AppError", () => {
  it("marks 4xx errors as operational failures", () => {
    const error = new AppError("Not found", 404);

    expect(error.message).toBe("Not found");
    expect(error.statusCode).toBe(404);
    expect(error.status).toBe("fail");
    expect(error.isOperational).toBe(true);
  });

  it("marks 5xx errors as server errors", () => {
    const error = new AppError("Broken", 500);

    expect(error.status).toBe("error");
  });
});

describe("errorHandler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the message for 4xx errors", () => {
    const res = makeRes();
    errorHandler(new AppError("Invalid status transition", 400), req, res, next);

    expect(res.statusCode).toBe(400);
    expect(res.body.message).toBe("Invalid status transition");
    expect(res.body.status).toBe("fail");
  });

  it("hides internal details for 5xx errors", () => {
    const res = makeRes();
    const internal = new Error("Prisma connection failed");

    errorHandler(internal, req, res, next);

    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe(
      "Something went wrong internal to the server.",
    );
    expect(res.body.message).not.toContain("Prisma");
    expect(res.body.stack).toBeDefined();
    expect(loggerMock.error).toHaveBeenCalledOnce();
  });
});

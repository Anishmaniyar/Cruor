import { describe, it, expect, beforeEach, vi } from "vitest";

const prismaMock = {};

vi.mock("@/db.js", () => ({ default: prismaMock }));

const requestRepository = {
  findRequestByIdRepo: vi.fn(),
  findOpenRequestForBloodGroupRepo: vi.fn(),
  updateBloodRequestRepo: vi.fn(),
};
vi.mock("@/modules/blood-request/bloodRequest.repository.js", () => requestRepository);

const responseRepository = {
  findMyResponseRepo: vi.fn(),
  createResponseRepo: vi.fn(),
  findResponseByIdRepo: vi.fn(),
  updateResponseStatusTxRepo: vi.fn(),
  getResponsesCountsTxRepo: vi.fn(),
};
vi.mock(
  "@/modules/blood-request/bloodRequestResponse.repository.js",
  () => responseRepository,
);

const inventoryMock = {
  getAvailableUnitsRepository: vi.fn(),
};
vi.mock("@/modules/blood-units/inventory.repository.js", () => inventoryMock);

const notificationMock = {
  send: vi.fn(),
};
vi.mock("@/modules/notifications/notification.service.js", () => notificationMock);

const { acceptBloodRequestService } = await import(
  "@/modules/blood-request/bloodRequest.service.js"
);

const baseRequest = {
  id: "request-1",
  requestingHospitalId: "hospital-requester",
  bloodGroup: "O+",
  unitsRequired: 2,
  status: "OPEN",
};

describe("offer acceptance rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects a missing request", async () => {
    requestRepository.findRequestByIdRepo.mockResolvedValue(null);

    await expect(
      acceptBloodRequestService("hospital-responder", "request-1"),
    ).rejects.toThrow("Blood request not found");
  });

  it("rejects a request that is no longer open", async () => {
    requestRepository.findRequestByIdRepo.mockResolvedValue({
      ...baseRequest,
      status: "FULFILLED",
    });

    await expect(
      acceptBloodRequestService("hospital-responder", "request-1"),
    ).rejects.toThrow("This request is no longer open for responses");
  });

  it("rejects accepting your own request", async () => {
    requestRepository.findRequestByIdRepo.mockResolvedValue(baseRequest);

    await expect(
      acceptBloodRequestService("hospital-requester", "request-1"),
    ).rejects.toThrow("You cannot respond to your own request");
  });

  it("rejects a duplicate offer from the same hospital", async () => {
    requestRepository.findRequestByIdRepo.mockResolvedValue(baseRequest);
    responseRepository.findMyResponseRepo.mockResolvedValue({ id: "existing" });

    await expect(
      acceptBloodRequestService("hospital-responder", "request-1"),
    ).rejects.toThrow("You have already responded to this request");
  });

  it("rejects an offer when stock is too low", async () => {
    requestRepository.findRequestByIdRepo.mockResolvedValue(baseRequest);
    responseRepository.findMyResponseRepo.mockResolvedValue(null);
    inventoryMock.getAvailableUnitsRepository.mockResolvedValue(1);

    await expect(
      acceptBloodRequestService("hospital-responder", "request-1"),
    ).rejects.toThrow("Insufficient blood units available to fulfill this request");
  });

  it("creates an ACCEPTED offer and notifies the requester", async () => {
    requestRepository.findRequestByIdRepo.mockResolvedValue(baseRequest);
    responseRepository.findMyResponseRepo.mockResolvedValue(null);
    inventoryMock.getAvailableUnitsRepository.mockResolvedValue(2);
    responseRepository.createResponseRepo.mockResolvedValue({
      id: "offer-1",
      status: "ACCEPTED",
    });

    const result = await acceptBloodRequestService(
      "hospital-responder",
      "request-1",
    );

    expect(result.status).toBe("ACCEPTED");
    expect(responseRepository.createResponseRepo).toHaveBeenCalledWith({
      bloodRequestId: "request-1",
      respondingHospitalId: "hospital-responder",
      status: "ACCEPTED",
    });
    expect(notificationMock.send).toHaveBeenCalledOnce();
  });
});

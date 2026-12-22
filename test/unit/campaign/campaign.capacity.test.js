import { describe, it, expect, beforeEach, vi } from "vitest";

const tx = {
  campaignRegistration: {
    findFirst: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
  },
};

const prismaMock = {
  $transaction: vi.fn(async (callback) => callback(tx)),
};

vi.mock("@/db.js", () => ({ default: prismaMock }));

const repositoryMock = {
  findCampaignId: vi.fn(),
  campaignExists: vi.fn(),
  countCampaignRegistrations: vi.fn(),
  updateCampaignRepository: vi.fn(),
};

vi.mock("@/modules/campaign/campaign.repository.js", () => repositoryMock);

const { registerCampaignService, updateCampaignService } = await import(
  "@/modules/campaign/campaign.service.js"
);

const futureCampaign = () => {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d;
};

describe("campaign capacity rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (callback) => callback(tx));
  });

  it("rejects registration when the campaign is full", async () => {
    repositoryMock.findCampaignId.mockResolvedValue({
      id: "campaign-1",
      targetDonors: 1,
      campaignDate: futureCampaign(),
    });
    tx.campaignRegistration.findFirst.mockResolvedValue(null);
    tx.campaignRegistration.count.mockResolvedValue(1);

    await expect(registerCampaignService("user-1", "campaign-1")).rejects.toThrow(
      "Campaign registration limit reached",
    );
    expect(tx.campaignRegistration.create).not.toHaveBeenCalled();
  });

  it("allows registration while a seat is free", async () => {
    repositoryMock.findCampaignId.mockResolvedValue({
      id: "campaign-1",
      targetDonors: 2,
      campaignDate: futureCampaign(),
    });
    tx.campaignRegistration.findFirst.mockResolvedValue(null);
    tx.campaignRegistration.count.mockResolvedValue(1);
    tx.campaignRegistration.create.mockResolvedValue({
      id: "registration-1",
      status: "REGISTERED",
    });

    const result = await registerCampaignService("user-1", "campaign-1");

    expect(result.id).toBe("registration-1");
    expect(tx.campaignRegistration.create).toHaveBeenCalledOnce();
  });

  it("rejects a duplicate registration", async () => {
    repositoryMock.findCampaignId.mockResolvedValue({
      id: "campaign-1",
      targetDonors: 10,
      campaignDate: futureCampaign(),
    });
    tx.campaignRegistration.findFirst.mockResolvedValue({ id: "existing" });

    await expect(registerCampaignService("user-1", "campaign-1")).rejects.toThrow(
      "User already registered for this campaign",
    );
  });

  it("rejects lowering the target below the registered count", async () => {
    repositoryMock.campaignExists.mockResolvedValue({
      id: "campaign-1",
      hospitalId: "hospital-1",
      targetDonors: 10,
      campaignDate: futureCampaign(),
    });
    repositoryMock.countCampaignRegistrations.mockResolvedValue(4);

    await expect(
      updateCampaignService("hospital-1", "campaign-1", { targetDonors: 3 }),
    ).rejects.toThrow("Target donors cannot be lower than the 4 registered donors");

    expect(repositoryMock.updateCampaignRepository).not.toHaveBeenCalled();
  });

  it("allows the target to equal the registered count", async () => {
    repositoryMock.campaignExists.mockResolvedValue({
      id: "campaign-1",
      hospitalId: "hospital-1",
      targetDonors: 10,
      campaignDate: futureCampaign(),
    });
    repositoryMock.countCampaignRegistrations.mockResolvedValue(4);
    repositoryMock.updateCampaignRepository.mockResolvedValue({
      id: "campaign-1",
      targetDonors: 4,
    });

    const result = await updateCampaignService("hospital-1", "campaign-1", {
      targetDonors: 4,
    });

    expect(result.targetDonors).toBe(4);
    expect(repositoryMock.updateCampaignRepository).toHaveBeenCalledWith(
      "campaign-1",
      expect.objectContaining({ targetDonors: 4 }),
    );
  });
});

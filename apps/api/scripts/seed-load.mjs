// Seed a dedicated load-test database.
// Run from apps/api so that @prisma/client and bcrypt resolve:
//   cd apps/api
//   DATABASE_URL=postgresql://.../cruor_load node ../../test/load/seed-load.mjs
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is required");
}

const parsed = new URL(url);
if (parsed.hostname.includes("neon.tech") || !/load|test/i.test(parsed.pathname)) {
  throw new Error("Refusing to seed: the database must be a load or test database.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const passwordHash = await bcrypt.hash("LoadTest@1234", 10);

await prisma.$executeRawUnsafe(`
  DO $$
  DECLARE r RECORD;
  BEGIN
    FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations') LOOP
      EXECUTE format('TRUNCATE TABLE public.%I RESTART IDENTITY CASCADE', r.tablename);
    END LOOP;
  END $$;
`);

const [requester, source] = await Promise.all([
  prisma.hospital.create({
    data: {
      name: "Load Requester Hospital",
      email: "load-requester@cruor.test",
      passwordHash,
      phoneNo: "+919100000001",
      address: "Load Test Address 1",
      registrationId: "LOAD-REQ-1",
      role: "HOSPITAL",
    },
  }),
  prisma.hospital.create({
    data: {
      name: "Load Source Hospital",
      email: "load-source@cruor.test",
      passwordHash,
      phoneNo: "+919100000002",
      address: "Load Test Address 2",
      registrationId: "LOAD-SRC-1",
      role: "HOSPITAL",
    },
  }),
]);

const donor = await prisma.user.create({
  data: {
    name: "Load Donor",
    email: "load-donor@cruor.test",
    passwordHash,
    phoneNo: "+919100000003",
    gender: "male",
    bloodGroup: "O+",
    dateOfBirth: new Date("1995-01-01"),
    address: "Load Test Donor Address",
    role: "USER",
  },
});

const future = new Date();
future.setDate(future.getDate() + 30);

await prisma.campaign.create({
  data: {
    hospitalId: source.id,
    campName: "Load Test Blood Drive",
    description: "A seeded campaign for load tests.",
    address: "Load Test Camp Address",
    campaignDate: future,
    startTime: new Date("1970-01-01T09:00:00.000Z"),
    endTime: new Date("1970-01-01T15:00:00.000Z"),
    targetDonors: 100,
    status: "ACTIVE",
  },
});

const openRequest = await prisma.bloodRequest.create({
  data: {
    requestingHospitalId: requester.id,
    bloodGroup: "O+",
    unitsRequired: 3,
    priority: "HIGH",
    reason: "Seeded open request for load testing.",
    status: "OPEN",
  },
});

const donation = await prisma.donation.create({
  data: {
    userId: donor.id,
    hospitalId: source.id,
    bloodGroup: "O+",
    volume: 450,
    status: "COMPLETED",
    donationDate: new Date(),
  },
});

const expiry = new Date();
expiry.setDate(expiry.getDate() + 40);

for (let i = 0; i < 20; i++) {
  await prisma.bloodUnit.create({
    data: {
      donationId: donation.id,
      donorId: donor.id,
      hospitalId: source.id,
      bloodGroup: "O+",
      componentType: "WHOLE_BLOOD",
      collectionDate: new Date(),
      expirationDate: expiry,
      volume: 450,
      storageLocation: "Load Shelf",
      currentStatus: "AVAILABLE",
    },
  });
}

await prisma.bloodTransfer.create({
  data: {
    requestId: openRequest.id,
    sourceHospitalId: source.id,
    destinationHospitalId: requester.id,
    unitsTransferred: 1,
    status: "PENDING",
  },
});

console.log(
  JSON.stringify(
    {
      requesterHospital: requester.id,
      sourceHospital: source.id,
      donor: donor.id,
      openRequest: openRequest.id,
    },
    null,
    2,
  ),
);

await prisma.$disconnect();

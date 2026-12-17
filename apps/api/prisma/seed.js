import bcrypt from "bcrypt";
import prisma from "../src/db.js";

const DONOR_PASSWORD = "Donor@1234";
const HOSPITAL_PASSWORD = "Hospital@1234";

const now = new Date();

function dateOnly(offsetDays) {
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date;
}

function timeOnly(hours, minutes = 0) {
  return new Date(Date.UTC(1970, 0, 1, hours, minutes, 0));
}

function isoDateTime(offsetDays, hours = 10, minutes = 0) {
  const date = dateOnly(offsetDays);
  date.setUTCHours(hours, minutes, 0, 0);
  return date;
}

const donorHash = await bcrypt.hash(DONOR_PASSWORD, 10);
const hospitalHash = await bcrypt.hash(HOSPITAL_PASSWORD, 10);

async function upsertUser(data) {
  return prisma.user.upsert({
    where: { email: data.email },
    update: {
      name: data.name,
      passwordHash: donorHash,
      phoneNo: data.phoneNo,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      address: data.address,
      role: "USER",
    },
    create: {
      id: data.id,
      name: data.name,
      email: data.email,
      passwordHash: donorHash,
      phoneNo: data.phoneNo,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      bloodGroup: data.bloodGroup,
      address: data.address,
      role: "USER",
    },
  });
}

async function upsertHospital(data) {
  return prisma.hospital.upsert({
    where: { email: data.email },
    update: {
      name: data.name,
      passwordHash: hospitalHash,
      phoneNo: data.phoneNo,
      address: data.address,
      registrationId: data.registrationId,
      role: "HOSPITAL",
    },
    create: {
      id: data.id,
      name: data.name,
      email: data.email,
      passwordHash: hospitalHash,
      phoneNo: data.phoneNo,
      address: data.address,
      registrationId: data.registrationId,
      role: "HOSPITAL",
    },
  });
}

function upsertAppointment(data, userId, hospitalId) {
  const payload = {
    userId,
    hospitalId,
    appointmentDate: data.date,
    appointmentTime: data.time,
    status: data.status,
  };
  return prisma.appointment.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertDonation(data, userId, hospitalId) {
  const payload = {
    userId,
    hospitalId,
    appointmentId: data.appointmentId ?? null,
    campaignRegistrationId: data.campaignRegistrationId ?? null,
    donationDate: data.date,
    bloodGroup: data.bloodGroup,
    volume: data.volume,
    status: data.status,
  };
  return prisma.donation.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload, createdAt: data.createdAt ?? now },
  });
}

function upsertBloodUnit(data, donorId, hospitalId) {
  const payload = {
    donationId: data.donationId,
    donorId,
    hospitalId,
    bloodGroup: data.bloodGroup,
    componentType: data.componentType,
    collectionDate: data.collectionDate,
    expirationDate: data.expirationDate,
    volume: data.volume,
    storageLocation: data.storageLocation,
    currentStatus: data.currentStatus,
  };
  return prisma.bloodUnit.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertCampaign(data, hospitalId) {
  const payload = {
    hospitalId,
    campName: data.campName,
    description: data.description,
    address: data.address,
    campaignDate: data.date,
    startTime: data.startTime,
    endTime: data.endTime,
    targetDonors: data.targetDonors,
    status: data.status,
  };
  return prisma.campaign.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertRegistration(data, userId, campaignId) {
  const payload = {
    userId,
    campaignId,
    status: data.status ?? "REGISTERED",
    registeredAt: data.registeredAt ?? now,
  };
  return prisma.campaignRegistration.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertBloodRequest(data, hospitalId) {
  const payload = {
    requestingHospitalId: hospitalId,
    bloodGroup: data.bloodGroup,
    unitsRequired: data.unitsRequired,
    priority: data.priority,
    reason: data.reason,
    status: data.status,
    createdAt: data.createdAt ?? now,
  };
  return prisma.bloodRequest.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertResponse(data, requestId, hospitalId) {
  const payload = {
    bloodRequestId: requestId,
    respondingHospitalId: hospitalId,
    status: data.status,
    notes: data.notes ?? null,
  };
  return prisma.bloodRequestResponse.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertTransfer(data, requestId, sourceId, destinationId) {
  const payload = {
    requestId,
    sourceHospitalId: sourceId,
    destinationHospitalId: destinationId,
    unitsTransferred: data.unitsTransferred,
    status: data.status,
    dispatchedAt: data.dispatchedAt ?? null,
    receivedAt: data.receivedAt ?? null,
    completedAt: data.completedAt ?? null,
    notes: data.notes ?? null,
    createdAt: data.createdAt ?? now,
  };
  return prisma.bloodTransfer.upsert({
    where: { id: data.id },
    update: payload,
    create: { id: data.id, ...payload },
  });
}

function upsertTransferUnit(transferId, bloodUnitId) {
  return prisma.transferBloodUnit.upsert({
    where: { transferId_bloodUnitId: { transferId, bloodUnitId } },
    update: {},
    create: { transferId, bloodUnitId },
  });
}

async function main() {
  const [ananya, ravi, priya, amit, sneha, vikram, meera, kavita, rahul] =
    await Promise.all([
      upsertUser({
        id: "seed-user-ananya",
        name: "Ananya Sharma",
        email: "ananya.sharma@cruor.app",
        phoneNo: "+919876543210",
        dateOfBirth: new Date("1996-04-12T00:00:00.000Z"),
        gender: "female",
        bloodGroup: "O+",
        address: "Flat 302, Lotus Residency, Kothrud, Pune 411038",
      }),
      upsertUser({
        id: "seed-user-ravi",
        name: "Ravi Sharma",
        email: "ravi.sharma@cruor.app",
        phoneNo: "+919988766554",
        dateOfBirth: new Date("1992-08-21T00:00:00.000Z"),
        gender: "male",
        bloodGroup: "O+",
        address: "Kothrud, Pune 411038",
      }),
      upsertUser({
        id: "seed-user-priya",
        name: "Priya Patel",
        email: "priya.patel@cruor.app",
        phoneNo: "+919811122334",
        dateOfBirth: new Date("1995-02-17T00:00:00.000Z"),
        gender: "female",
        bloodGroup: "A+",
        address: "Deccan, Pune 411004",
      }),
      upsertUser({
        id: "seed-user-amit",
        name: "Amit Singh",
        email: "amit.singh@cruor.app",
        phoneNo: "+919899988776",
        dateOfBirth: new Date("1989-11-03T00:00:00.000Z"),
        gender: "male",
        bloodGroup: "B+",
        address: "Hadapsar, Pune 411028",
      }),
      upsertUser({
        id: "seed-user-sneha",
        name: "Sneha Reddy",
        email: "sneha.reddy@cruor.app",
        phoneNo: "+919765432109",
        dateOfBirth: new Date("1998-06-25T00:00:00.000Z"),
        gender: "female",
        bloodGroup: "AB+",
        address: "Baner, Pune 411045",
      }),
      upsertUser({
        id: "seed-user-vikram",
        name: "Vikram Joshi",
        email: "vikram.joshi@cruor.app",
        phoneNo: "+919812345678",
        dateOfBirth: new Date("1991-01-14T00:00:00.000Z"),
        gender: "male",
        bloodGroup: "O-",
        address: "Aundh, Pune 411007",
      }),
      upsertUser({
        id: "seed-user-meera",
        name: "Meera Nair",
        email: "meera.nair@cruor.app",
        phoneNo: "+919876501234",
        dateOfBirth: new Date("1994-09-09T00:00:00.000Z"),
        gender: "female",
        bloodGroup: "B-",
        address: "Wakad, Pune 411057",
      }),
      upsertUser({
        id: "seed-user-kavita",
        name: "Kavita Desai",
        email: "kavita.desai@cruor.app",
        phoneNo: "+919800011223",
        dateOfBirth: new Date("1993-03-18T00:00:00.000Z"),
        gender: "female",
        bloodGroup: "AB-",
        address: "Kharadi, Pune 411014",
      }),
      upsertUser({
        id: "seed-user-rahul",
        name: "Rahul Verma",
        email: "rahul.verma@cruor.app",
        phoneNo: "+919820112233",
        dateOfBirth: new Date("1990-12-05T00:00:00.000Z"),
        gender: "male",
        bloodGroup: "A-",
        address: "Pimpri, Pune 411018",
      }),
    ]);

  const [cityCare, sunrise, greenValley] = await Promise.all([
    upsertHospital({
      id: "seed-hospital-citycare",
      name: "City Care Hospital",
      email: "admin@citycarehospital.org",
      phoneNo: "+912040001200",
      address: "12 MG Road, Pune, Maharashtra 411001",
      registrationId: "HOSP-PUNE-2026-001",
    }),
    upsertHospital({
      id: "seed-hospital-sunrise",
      name: "Sunrise Multispeciality Hospital",
      email: "coordinator@sunrisehospital.org",
      phoneNo: "+912041002200",
      address: "45 FC Road, Pune, Maharashtra 411004",
      registrationId: "HOSP-PUNE-2026-002",
    }),
    upsertHospital({
      id: "seed-hospital-greenvalley",
      name: "Green Valley Medical Center",
      email: "care@greenvalleymed.org",
      phoneNo: "+912042003300",
      address: "88 Baner Road, Pune, Maharashtra 411045",
      registrationId: "HOSP-PUNE-2026-003",
    }),
  ]);

  const appointments = [
    {
      id: "seed-appt-ananya-upcoming",
      user: ananya.id,
      hospital: cityCare.id,
      date: dateOnly(3),
      time: timeOnly(10, 30),
      status: "CONFIRMED",
    },
    {
      id: "seed-appt-ananya-completed",
      user: ananya.id,
      hospital: cityCare.id,
      date: dateOnly(-42),
      time: timeOnly(10, 30),
      status: "COMPLETED",
    },
    {
      id: "seed-appt-ananya-cancelled",
      user: ananya.id,
      hospital: greenValley.id,
      date: dateOnly(-75),
      time: timeOnly(14, 0),
      status: "CANCELLED",
    },
    {
      id: "seed-appt-ravi-today",
      user: ravi.id,
      hospital: cityCare.id,
      date: dateOnly(0),
      time: timeOnly(9, 0),
      status: "CONFIRMED",
    },
    {
      id: "seed-appt-priya-today",
      user: priya.id,
      hospital: cityCare.id,
      date: dateOnly(0),
      time: timeOnly(10, 30),
      status: "BOOKED",
    },
    {
      id: "seed-appt-amit-today",
      user: amit.id,
      hospital: cityCare.id,
      date: dateOnly(0),
      time: timeOnly(11, 45),
      status: "CONFIRMED",
    },
    {
      id: "seed-appt-sneha-today",
      user: sneha.id,
      hospital: cityCare.id,
      date: dateOnly(0),
      time: timeOnly(14, 0),
      status: "BOOKED",
    },
    {
      id: "seed-appt-vikram-today",
      user: vikram.id,
      hospital: cityCare.id,
      date: dateOnly(0),
      time: timeOnly(15, 30),
      status: "CONFIRMED",
    },
    {
      id: "seed-appt-meera-tomorrow",
      user: meera.id,
      hospital: cityCare.id,
      date: dateOnly(1),
      time: timeOnly(9, 30),
      status: "BOOKED",
    },
    {
      id: "seed-appt-rahul-upcoming",
      user: rahul.id,
      hospital: cityCare.id,
      date: dateOnly(2),
      time: timeOnly(11, 0),
      status: "CONFIRMED",
    },
  ];

  for (const appointment of appointments) {
    await upsertAppointment(appointment, appointment.user, appointment.hospital);
  }

  const campaigns = [
    {
      id: "seed-camp-hope",
      hospital: cityCare.id,
      campName: "Hope Blood Drive",
      description:
        "Join our community blood donation drive and help us keep the city's blood banks stocked for patients in need.",
      address: "City Care Hospital, 12 MG Road, Pune",
      date: dateOnly(5),
      startTime: timeOnly(9, 0),
      endTime: timeOnly(15, 0),
      targetDonors: 100,
      status: "ACTIVE",
    },
    {
      id: "seed-camp-corporate",
      hospital: cityCare.id,
      campName: "Corporate Donor Camp",
      description:
        "A workplace donation camp for local businesses and their employees.",
      address: "Tech Park, Hinjewadi, Pune",
      date: dateOnly(12),
      startTime: timeOnly(10, 0),
      endTime: timeOnly(16, 0),
      targetDonors: 80,
      status: "CREATED",
    },
    {
      id: "seed-camp-monsoon",
      hospital: greenValley.id,
      campName: "Monsoon Community Drive",
      description:
        "A completed community drive that collected blood units across the district.",
      address: "Green Valley Medical Center, Baner Road, Pune",
      date: dateOnly(-20),
      startTime: timeOnly(8, 30),
      endTime: timeOnly(14, 30),
      targetDonors: 75,
      status: "FINISHED",
    },
    {
      id: "seed-camp-sunrise",
      hospital: sunrise.id,
      campName: "Sunrise Community Drive",
      description:
        "A neighbourhood blood donation drive open to first-time and regular donors.",
      address: "Sunrise Hospital Grounds, FC Road, Pune",
      date: dateOnly(8),
      startTime: timeOnly(9, 0),
      endTime: timeOnly(15, 0),
      targetDonors: 60,
      status: "ACTIVE",
    },
  ];

  for (const campaign of campaigns) {
    await upsertCampaign(campaign, campaign.hospital);
  }

  const registrations = [
    {
      id: "seed-reg-ananya-hope",
      userId: ananya.id,
      campaignId: "seed-camp-hope",
      registeredAt: isoDateTime(-1, 12, 0),
    },
    {
      id: "seed-reg-ravi-hope",
      userId: ravi.id,
      campaignId: "seed-camp-hope",
      registeredAt: isoDateTime(-2, 9, 30),
    },
    {
      id: "seed-reg-priya-hope",
      userId: priya.id,
      campaignId: "seed-camp-hope",
      registeredAt: isoDateTime(-2, 11, 0),
    },
    {
      id: "seed-reg-amit-hope",
      userId: amit.id,
      campaignId: "seed-camp-hope",
      registeredAt: isoDateTime(-3, 14, 0),
    },
    {
      id: "seed-reg-sneha-hope",
      userId: sneha.id,
      campaignId: "seed-camp-hope",
      registeredAt: isoDateTime(-3, 16, 30),
    },
    {
      id: "seed-reg-vikram-hope",
      userId: vikram.id,
      campaignId: "seed-camp-hope",
      registeredAt: isoDateTime(-4, 10, 0),
    },
    {
      id: "seed-reg-meera-corporate",
      userId: meera.id,
      campaignId: "seed-camp-corporate",
      registeredAt: isoDateTime(-2, 15, 0),
    },
    {
      id: "seed-reg-rahul-corporate",
      userId: rahul.id,
      campaignId: "seed-camp-corporate",
      registeredAt: isoDateTime(-1, 15, 0),
    },
    {
      id: "seed-reg-ananya-monsoon",
      userId: ananya.id,
      campaignId: "seed-camp-monsoon",
      registeredAt: isoDateTime(-24, 11, 0),
    },
    {
      id: "seed-reg-ravi-monsoon",
      userId: ravi.id,
      campaignId: "seed-camp-monsoon",
      registeredAt: isoDateTime(-24, 12, 0),
    },
    {
      id: "seed-reg-priya-sunrise",
      userId: priya.id,
      campaignId: "seed-camp-sunrise",
      registeredAt: isoDateTime(-1, 14, 0),
    },
    {
      id: "seed-reg-kavita-sunrise",
      userId: kavita.id,
      campaignId: "seed-camp-sunrise",
      registeredAt: isoDateTime(-2, 10, 0),
    },
  ];

  for (const registration of registrations) {
    await upsertRegistration(
      registration,
      registration.userId,
      registration.campaignId,
    );
  }

  const donations = [
    {
      id: "seed-don-ananya-appt",
      userId: ananya.id,
      hospitalId: cityCare.id,
      appointmentId: "seed-appt-ananya-completed",
      date: dateOnly(-42),
      bloodGroup: "O+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-42, 11, 0),
    },
    {
      id: "seed-don-ananya-camp",
      userId: ananya.id,
      hospitalId: greenValley.id,
      campaignRegistrationId: "seed-reg-ananya-monsoon",
      date: dateOnly(-20),
      bloodGroup: "O+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-20, 12, 0),
    },
    {
      id: "seed-don-ananya-sunrise",
      userId: ananya.id,
      hospitalId: sunrise.id,
      date: dateOnly(-98),
      bloodGroup: "O+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-98, 10, 0),
    },
    {
      id: "seed-don-ravi",
      userId: ravi.id,
      hospitalId: cityCare.id,
      date: dateOnly(-10),
      bloodGroup: "O+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-10, 9, 30),
    },
    {
      id: "seed-don-priya",
      userId: priya.id,
      hospitalId: cityCare.id,
      date: dateOnly(-9),
      bloodGroup: "A+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-9, 10, 30),
    },
    {
      id: "seed-don-amit",
      userId: amit.id,
      hospitalId: cityCare.id,
      date: dateOnly(-8),
      bloodGroup: "B+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-8, 11, 30),
    },
    {
      id: "seed-don-sneha",
      userId: sneha.id,
      hospitalId: cityCare.id,
      date: dateOnly(-7),
      bloodGroup: "AB+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-7, 13, 0),
    },
    {
      id: "seed-don-vikram",
      userId: vikram.id,
      hospitalId: cityCare.id,
      date: dateOnly(-6),
      bloodGroup: "O-",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-6, 9, 0),
    },
    {
      id: "seed-don-meera",
      userId: meera.id,
      hospitalId: cityCare.id,
      date: dateOnly(-5),
      bloodGroup: "B-",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-5, 10, 0),
    },
    {
      id: "seed-don-kavita",
      userId: kavita.id,
      hospitalId: cityCare.id,
      date: dateOnly(-4),
      bloodGroup: "AB-",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-4, 11, 0),
    },
    {
      id: "seed-don-rahul",
      userId: rahul.id,
      hospitalId: cityCare.id,
      date: dateOnly(-3),
      bloodGroup: "A-",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-3, 12, 0),
    },
    {
      id: "seed-don-expired",
      userId: priya.id,
      hospitalId: cityCare.id,
      date: dateOnly(-47),
      bloodGroup: "A+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-47, 9, 0),
    },
    {
      id: "seed-don-transfer-1",
      userId: ravi.id,
      hospitalId: cityCare.id,
      date: dateOnly(-3),
      bloodGroup: "O+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-3, 9, 0),
    },
    {
      id: "seed-don-transfer-2",
      userId: amit.id,
      hospitalId: cityCare.id,
      date: dateOnly(-5),
      bloodGroup: "B+",
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-5, 12, 0),
    },
  ];

  for (const donation of donations) {
    await upsertDonation(donation, donation.userId, donation.hospitalId);
  }

  const bloodUnits = [
    {
      id: "seed-unit-1",
      donationId: "seed-don-ravi",
      donorId: ravi.id,
      bloodGroup: "O+",
      componentType: "Whole Blood",
      dateOffset: -10,
      expiryOffset: 3,
      volume: 450,
      storageLocation: "Cold Room A - Shelf 1",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-2",
      donationId: "seed-don-ravi",
      donorId: ravi.id,
      bloodGroup: "O+",
      componentType: "Plasma",
      dateOffset: -10,
      expiryOffset: 23,
      volume: 200,
      storageLocation: "Cold Room A - Shelf 2",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-3",
      donationId: "seed-don-priya",
      donorId: priya.id,
      bloodGroup: "A+",
      componentType: "Whole Blood",
      dateOffset: -9,
      expiryOffset: 5,
      volume: 450,
      storageLocation: "Cold Room A - Shelf 3",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-4",
      donationId: "seed-don-priya",
      donorId: priya.id,
      bloodGroup: "A+",
      componentType: "Plasma",
      dateOffset: -9,
      expiryOffset: 28,
      volume: 200,
      storageLocation: "Cold Room A - Shelf 4",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-5",
      donationId: "seed-don-amit",
      donorId: amit.id,
      bloodGroup: "B+",
      componentType: "Whole Blood",
      dateOffset: -8,
      expiryOffset: 6,
      volume: 450,
      storageLocation: "Cold Room B - Shelf 1",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-6",
      donationId: "seed-don-amit",
      donorId: amit.id,
      bloodGroup: "B+",
      componentType: "Whole Blood",
      dateOffset: -8,
      expiryOffset: 30,
      volume: 450,
      storageLocation: "Cold Room B - Shelf 2",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-7",
      donationId: "seed-don-sneha",
      donorId: sneha.id,
      bloodGroup: "AB+",
      componentType: "Whole Blood",
      dateOffset: -7,
      expiryOffset: 31,
      volume: 450,
      storageLocation: "Cold Room B - Shelf 3",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-8",
      donationId: "seed-don-sneha",
      donorId: sneha.id,
      bloodGroup: "AB+",
      componentType: "Platelets",
      dateOffset: -7,
      expiryOffset: 2,
      volume: 250,
      storageLocation: "Cold Room B - Shelf 4",
      currentStatus: "RESERVED",
    },
    {
      id: "seed-unit-9",
      donationId: "seed-don-vikram",
      donorId: vikram.id,
      bloodGroup: "O-",
      componentType: "Whole Blood",
      dateOffset: -6,
      expiryOffset: 27,
      volume: 450,
      storageLocation: "Cold Room C - Shelf 1",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-10",
      donationId: "seed-don-meera",
      donorId: meera.id,
      bloodGroup: "B-",
      componentType: "Whole Blood",
      dateOffset: -5,
      expiryOffset: 29,
      volume: 450,
      storageLocation: "Cold Room C - Shelf 2",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-11",
      donationId: "seed-don-kavita",
      donorId: kavita.id,
      bloodGroup: "AB-",
      componentType: "Whole Blood",
      dateOffset: -4,
      expiryOffset: 32,
      volume: 450,
      storageLocation: "Cold Room C - Shelf 3",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-12",
      donationId: "seed-don-rahul",
      donorId: rahul.id,
      bloodGroup: "A-",
      componentType: "Whole Blood",
      dateOffset: -3,
      expiryOffset: 33,
      volume: 450,
      storageLocation: "Cold Room C - Shelf 4",
      currentStatus: "AVAILABLE",
    },
    {
      id: "seed-unit-13",
      donationId: "seed-don-expired",
      donorId: priya.id,
      bloodGroup: "A+",
      componentType: "Whole Blood",
      dateOffset: -47,
      expiryOffset: -2,
      volume: 450,
      storageLocation: "Quarantine - Shelf 1",
      currentStatus: "EXPIRED",
    },
    {
      id: "seed-unit-transfer-1",
      donationId: "seed-don-transfer-1",
      donorId: ravi.id,
      bloodGroup: "O+",
      componentType: "Whole Blood",
      dateOffset: -3,
      expiryOffset: 35,
      volume: 450,
      storageLocation: "Reserved - Dispatch Bay A",
      currentStatus: "RESERVED",
    },
    {
      id: "seed-unit-transfer-2",
      donationId: "seed-don-transfer-1",
      donorId: ravi.id,
      bloodGroup: "O+",
      componentType: "Whole Blood",
      dateOffset: -3,
      expiryOffset: 35,
      volume: 450,
      storageLocation: "Reserved - Dispatch Bay B",
      currentStatus: "RESERVED",
    },
    {
      id: "seed-unit-transfer-3",
      donationId: "seed-don-transfer-2",
      donorId: amit.id,
      bloodGroup: "B+",
      componentType: "Whole Blood",
      dateOffset: -5,
      expiryOffset: 30,
      volume: 450,
      storageLocation: "Transferred - Batch 2026-08",
      currentStatus: "USED",
    },
  ];

  for (const unit of bloodUnits) {
    await upsertBloodUnit(
      {
        ...unit,
        collectionDate: dateOnly(unit.dateOffset),
        expirationDate: dateOnly(unit.expiryOffset),
      },
      unit.donorId,
      cityCare.id,
    );
  }

  const requests = [
    {
      id: "seed-req-open-1",
      hospitalId: sunrise.id,
      bloodGroup: "O-",
      unitsRequired: 3,
      priority: "HIGH",
      reason: "Emergency surgery — trauma patient",
      status: "OPEN",
      createdAt: isoDateTime(-1, 9, 15),
    },
    {
      id: "seed-req-open-2",
      hospitalId: greenValley.id,
      bloodGroup: "A+",
      unitsRequired: 2,
      priority: "MEDIUM",
      reason: "Scheduled transfusion",
      status: "OPEN",
      createdAt: isoDateTime(-1, 11, 40),
    },
    {
      id: "seed-req-open-3",
      hospitalId: sunrise.id,
      bloodGroup: "B+",
      unitsRequired: 1,
      priority: "LOW",
      reason: "Routine stock replenishment",
      status: "OPEN",
      createdAt: isoDateTime(-2, 10, 0),
    },
    {
      id: "seed-req-citycare",
      hospitalId: cityCare.id,
      bloodGroup: "O+",
      unitsRequired: 2,
      priority: "HIGH",
      reason: "Trauma centre restock",
      status: "OPEN",
      createdAt: isoDateTime(-1, 8, 30),
    },
    {
      id: "seed-req-fulfilled-1",
      hospitalId: sunrise.id,
      bloodGroup: "O+",
      unitsRequired: 2,
      priority: "HIGH",
      reason: "Planned cardiac surgery",
      status: "FULFILLED",
      createdAt: isoDateTime(-2, 14, 0),
    },
    {
      id: "seed-req-fulfilled-2",
      hospitalId: greenValley.id,
      bloodGroup: "B+",
      unitsRequired: 1,
      priority: "MEDIUM",
      reason: "Scheduled transfusion",
      status: "FULFILLED",
      createdAt: isoDateTime(-5, 9, 0),
    },
  ];

  for (const request of requests) {
    await upsertBloodRequest(request, request.hospitalId);
  }

  await upsertResponse(
    {
      id: "seed-resp-1",
      status: "ACCEPTED",
      notes: "Units reserved and ready for dispatch.",
    },
    "seed-req-fulfilled-1",
    cityCare.id,
  );

  await upsertResponse(
    {
      id: "seed-resp-2",
      status: "ACCEPTED",
      notes: "Handed over to Green Valley Medical Center.",
    },
    "seed-req-fulfilled-2",
    cityCare.id,
  );

  const transfers = [
    {
      id: "seed-transfer-1",
      requestId: "seed-req-fulfilled-1",
      sourceHospitalId: cityCare.id,
      destinationHospitalId: sunrise.id,
      unitsTransferred: 2,
      status: "PENDING",
      dispatchedAt: null,
      receivedAt: null,
      completedAt: null,
      notes: "Preparing two O+ whole blood units for dispatch.",
      createdAt: isoDateTime(-1, 9, 0),
      units: ["seed-unit-transfer-1", "seed-unit-transfer-2"],
    },
    {
      id: "seed-transfer-2",
      requestId: "seed-req-fulfilled-2",
      sourceHospitalId: cityCare.id,
      destinationHospitalId: greenValley.id,
      unitsTransferred: 1,
      status: "COMPLETED",
      dispatchedAt: isoDateTime(-4, 10, 0),
      receivedAt: isoDateTime(-4, 12, 30),
      completedAt: isoDateTime(-4, 13, 0),
      notes: "Delivered and verified by receiving hospital.",
      createdAt: isoDateTime(-5, 11, 0),
      units: ["seed-unit-transfer-3"],
    },
  ];

  for (const transfer of transfers) {
    await upsertTransfer(
      transfer,
      transfer.requestId,
      transfer.sourceHospitalId,
      transfer.destinationHospitalId,
    );
    for (const unitId of transfer.units) {
      await upsertTransferUnit(transfer.id, unitId);
    }
  }

  console.log("Seed complete.");
  console.log(`Donor login:    ${ananya.email} / ${DONOR_PASSWORD}`);
  console.log(`Hospital login: ${cityCare.email} / ${HOSPITAL_PASSWORD}`);
}

try {
  await main();
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

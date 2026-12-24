import bcrypt from "bcrypt";
import prisma from "../src/db.js";

// ─────────────────────────────────────────────────────────────────────────────
// Production opt-in protection
// ─────────────────────────────────────────────────────────────────────────────
if (
  process.env.NODE_ENV === "production" &&
  process.env.SEED_ALLOWED !== "true"
) {
  throw new Error(
    "Production seeding is blocked. Set SEED_ALLOWED=true to allow seeding the production database.",
  );
}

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

// ─────────────────────────────────────────────────────────────────────────────
// Helper upsert functions (idempotent)
// ─────────────────────────────────────────────────────────────────────────────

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

// ─────────────────────────────────────────────────────────────────────────────
// Main seed
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  // ───────── 1. Donor users (20) ─────────
  const donorData = [
    { id: "seed-user-01", name: "Ananya Sharma", email: "ananya.sharma@cruor.app", phoneNo: "+919876543210", dob: new Date("1996-04-12"), gender: "female", bloodGroup: "O+", addr: "Flat 302, Lotus Residency, Kothrud, Pune 411038" },
    { id: "seed-user-02", name: "Ravi Sharma", email: "ravi.sharma@cruor.app", phoneNo: "+919988766554", dob: new Date("1992-08-21"), gender: "male", bloodGroup: "O+", addr: "Kothrud, Pune 411038" },
    { id: "seed-user-03", name: "Priya Patel", email: "priya.patel@cruor.app", phoneNo: "+919811122334", dob: new Date("1995-02-17"), gender: "female", bloodGroup: "A+", addr: "Deccan, Pune 411004" },
    { id: "seed-user-04", name: "Amit Singh", email: "amit.singh@cruor.app", phoneNo: "+919899988776", dob: new Date("1989-11-03"), gender: "male", bloodGroup: "B+", addr: "Hadapsar, Pune 411028" },
    { id: "seed-user-05", name: "Sneha Reddy", email: "sneha.reddy@cruor.app", phoneNo: "+919765432109", dob: new Date("1998-06-25"), gender: "female", bloodGroup: "AB+", addr: "Baner, Pune 411045" },
    { id: "seed-user-06", name: "Vikram Joshi", email: "vikram.joshi@cruor.app", phoneNo: "+919812345678", dob: new Date("1991-01-14"), gender: "male", bloodGroup: "O-", addr: "Aundh, Pune 411007" },
    { id: "seed-user-07", name: "Meera Nair", email: "meera.nair@cruor.app", phoneNo: "+919876501234", dob: new Date("1994-09-09"), gender: "female", bloodGroup: "B-", addr: "Wakad, Pune 411057" },
    { id: "seed-user-08", name: "Kavita Desai", email: "kavita.desai@cruor.app", phoneNo: "+919800011223", dob: new Date("1993-03-18"), gender: "female", bloodGroup: "AB-", addr: "Kharadi, Pune 411014" },
    { id: "seed-user-09", name: "Rahul Verma", email: "rahul.verma@cruor.app", phoneNo: "+919820112233", dob: new Date("1990-12-05"), gender: "male", bloodGroup: "A-", addr: "Pimpri, Pune 411018" },
    { id: "seed-user-10", name: "Pooja Iyer", email: "pooja.iyer@cruor.app", phoneNo: "+919833445566", dob: new Date("1997-07-22"), gender: "female", bloodGroup: "O+", addr: "Camp, Pune 411001" },
    { id: "seed-user-11", name: "Suresh Patil", email: "suresh.patil@cruor.app", phoneNo: "+919844556677", dob: new Date("1988-03-30"), gender: "male", bloodGroup: "B+", addr: "Satara Road, Pune 411043" },
    { id: "seed-user-12", name: "Neha Gupta", email: "neha.gupta@cruor.app", phoneNo: "+919855667788", dob: new Date("1996-11-08"), gender: "female", bloodGroup: "A-", addr: "Viman Nagar, Pune 411014" },
    { id: "seed-user-13", name: "Arjun Rao", email: "arjun.rao@cruor.app", phoneNo: "+919866778899", dob: new Date("1993-05-15"), gender: "male", bloodGroup: "O-", addr: "Hinjewadi, Pune 411057" },
    { id: "seed-user-14", name: "Divya Menon", email: "divya.menon@cruor.app", phoneNo: "+919877889900", dob: new Date("1999-01-20"), gender: "female", bloodGroup: "AB+", addr: "Magarpatta, Pune 411028" },
    { id: "seed-user-15", name: "Karan Shah", email: "karan.shah@cruor.app", phoneNo: "+919888990011", dob: new Date("1991-08-12"), gender: "male", bloodGroup: "B-", addr: "Wagholi, Pune 412207" },
    { id: "seed-user-16", name: "Lakshmi Nair", email: "lakshmi.nair@cruor.app", phoneNo: "+919899001122", dob: new Date("1995-04-08"), gender: "female", bloodGroup: "O+", addr: "Kondhwa, Pune 411048" },
    { id: "seed-user-17", name: "Rohan Deshmukh", email: "rohan.deshmukh@cruor.app", phoneNo: "+919900112233", dob: new Date("1994-12-25"), gender: "male", bloodGroup: "A+", addr: "Nagar Road, Pune 411014" },
    { id: "seed-user-18", name: "Snehal Kulkarni", email: "snehal.kulkarni@cruor.app", phoneNo: "+919911223344", dob: new Date("1998-09-17"), gender: "female", bloodGroup: "O-", addr: "Dhayari, Pune 411041" },
    { id: "seed-user-19", name: "Aditi Joshi", email: "aditi.joshi@cruor.app", phoneNo: "+919922334455", dob: new Date("1992-02-28"), gender: "female", bloodGroup: "AB-", addr: "Pashan, Pune 411021" },
    { id: "seed-user-20", name: "Mohan Reddy", email: "mohan.reddy@cruor.app", phoneNo: "+919933445566", dob: new Date("1990-06-14"), gender: "male", bloodGroup: "B+", addr: "Loni Kalbhor, Pune 412201" },
  ];

  const users = await Promise.all(
    donorData.map((d) =>
      upsertUser({
        id: d.id,
        name: d.name,
        email: d.email,
        phoneNo: d.phoneNo,
        dateOfBirth: d.dob,
        gender: d.gender,
        bloodGroup: d.bloodGroup,
        address: d.addr,
      }),
    ),
  );

  // ───────── 2. Hospitals (10) ─────────
  const hospitalData = [
    { id: "seed-hospital-01", name: "City Care Hospital", email: "admin@citycarehospital.org", phone: "+912040001200", addr: "12 MG Road, Pune, Maharashtra 411001", reg: "HOSP-PUNE-2026-001" },
    { id: "seed-hospital-02", name: "Sunrise Multispeciality Hospital", email: "coordinator@sunrisehospital.org", phone: "+912041002200", addr: "45 FC Road, Pune, Maharashtra 411004", reg: "HOSP-PUNE-2026-002" },
    { id: "seed-hospital-03", name: "Green Valley Medical Center", email: "care@greenvalleymed.org", phone: "+912042003300", addr: "88 Baner Road, Pune, Maharashtra 411045", reg: "HOSP-PUNE-2026-003" },
    { id: "seed-hospital-04", name: "Ruby Hall Clinic", email: "admin@rubyhall.org", phone: "+912043004400", addr: "40 Sassoon Road, Pune, Maharashtra 411001", reg: "HOSP-PUNE-2026-004" },
    { id: "seed-hospital-05", name: "Sahyadri Hospital", email: "ops@sahyadri.org", phone: "+912044005500", addr: "Karve Road, Pune, Maharashtra 411004", reg: "HOSP-PUNE-2026-005" },
    { id: "seed-hospital-06", name: "Deenanath Mangeshkar Hospital", email: "admin@dmh.org", phone: "+912045006600", addr: "Erandwane, Pune, Maharashtra 411004", reg: "HOSP-PUNE-2026-006" },
    { id: "seed-hospital-07", name: "Aditya Birla Memorial Hospital", email: "care@abmh.org", phone: "+912046007700", addr: "Moshi, Pune, Maharashtra 412105", reg: "HOSP-PUNE-2026-007" },
    { id: "seed-hospital-08", name: "KEM Hospital", email: "admin@kemh.org", phone: "+912047008800", addr: "Rasta Peth, Pune, Maharashtra 411011", reg: "HOSP-PUNE-2026-008" },
    { id: "seed-hospital-09", name: "Jehangir Hospital", email: "ops@jehangir.org", phone: "+912048009900", addr: "32 Sassoon Road, Pune, Maharashtra 411001", reg: "HOSP-PUNE-2026-009" },
    { id: "seed-hospital-10", name: "Columbia Asia Hospital", email: "care@columbiaasia.org", phone: "+912049000011", addr: "Nagarra Road, Chandan Nagar, Pune, Maharashtra 411014", reg: "HOSP-PUNE-2026-010" },
  ];

  const hospitals = await Promise.all(
    hospitalData.map((h) =>
      upsertHospital({
        id: h.id,
        name: h.name,
        email: h.email,
        phoneNo: h.phone,
        address: h.addr,
        registrationId: h.reg,
      }),
    ),
  );

  // ───────── 3. Campaigns (30, 3 per hospital) ─────────
  // Schedule: active now (tIdx 0), upcoming within 7 days (tIdx 1), scheduled within 30 days (tIdx 2)
  const campaignTemplates = [
    {
      name: "Community Blood Drive",
      description: "Community blood donation drive open to all eligible donors.",
      targetDonors: 80,
    },
    {
      name: "Corporate Donor Camp",
      description: "Workplace donation camp for local businesses and employees.",
      targetDonors: 60,
    },
    {
      name: "Monsoon Health Camp",
      description: "Seasonal donation drive during monsoon to maintain stock levels.",
      targetDonors: 70,
    },
  ];

  const campaigns = [];

  hospitals.forEach((hospital, hIdx) => {
    campaignTemplates.forEach((tmpl, tIdx) => {
      let dateOffset;
      let status;

      if (tIdx === 0) {
        dateOffset = hIdx % 2 === 0 ? 2 : -5;
        status = hIdx % 2 === 0 ? "ACTIVE" : "FINISHED";
      } else if (tIdx === 1) {
        dateOffset = 3 + hIdx;
        status = "CREATED";
      } else {
        dateOffset = 10 + hIdx * 2;
        status = hIdx % 3 === 0 ? "CREATED" : "ACTIVE";
      }

      campaigns.push({
        id: `seed-camp-${String(hIdx + 1).padStart(2, "0")}-${String(tIdx + 1).padStart(2, "0")}`,
        hospital: hospital.id,
        campName: `${hospital.name} - ${tmpl.name}`,
        description: tmpl.description,
        address: hospital.address,
        date: dateOnly(dateOffset),
        startTime: timeOnly(9, 0),
        endTime: timeOnly(16, 0),
        targetDonors: tmpl.targetDonors,
        status,
      });
    });
  });

  for (const c of campaigns) {
    await upsertCampaign(c, c.hospital);
  }

  // ───────── 4. Campaign registrations ─────────
  const regAssignments = [
    { user: 0, camp: 0 }, { user: 1, camp: 0 }, { user: 2, camp: 0 }, { user: 3, camp: 0 }, { user: 4, camp: 0 },
    { user: 5, camp: 1 }, { user: 6, camp: 1 }, { user: 7, camp: 1 }, { user: 8, camp: 1 }, { user: 9, camp: 1 },
    { user: 10, camp: 2 }, { user: 11, camp: 2 }, { user: 12, camp: 2 }, { user: 13, camp: 2 }, { user: 14, camp: 2 },
    { user: 0, camp: 3 }, { user: 1, camp: 4 }, { user: 2, camp: 5 }, { user: 3, camp: 6 }, { user: 4, camp: 7 },
    { user: 5, camp: 8 }, { user: 6, camp: 9 }, { user: 7, camp: 10 }, { user: 8, camp: 11 }, { user: 9, camp: 12 },
    { user: 10, camp: 13 }, { user: 11, camp: 14 }, { user: 12, camp: 15 }, { user: 13, camp: 16 }, { user: 14, camp: 17 },
  ];

  let regCounter = 0;
  for (const { user: uIdx, camp: cIdx } of regAssignments) {
    if (uIdx >= users.length || cIdx >= campaigns.length) continue;
    regCounter++;
    const status = cIdx < 2 ? "COMPLETED" : "REGISTERED";
    await upsertRegistration(
      {
        id: `seed-reg-${String(regCounter).padStart(3, "0")}`,
        userId: users[uIdx].id,
        campaignId: campaigns[cIdx].id,
        status,
        registeredAt: isoDateTime(-regCounter, 10, 0),
      },
      users[uIdx].id,
      campaigns[cIdx].id,
    );
  }

  // ───────── 5. Appointments (30+) ─────────
  const appointmentStatuses = ["BOOKED", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
  const appointments = [];
  let apptIdx = 0;

  for (let u = 0; u < 15; u++) {
    for (let a = 0; a < 2; a++) {
      apptIdx++;
      const hIdx = u % 10;
      const status = appointmentStatuses[(u + a) % appointmentStatuses.length];
      const dateOffset = status === "COMPLETED" ? -(20 + u * 2 + a) : 1 + u + a;
      appointments.push({
        id: `seed-appt-${String(apptIdx).padStart(3, "0")}`,
        user: users[u].id,
        hospital: hospitals[hIdx].id,
        date: dateOnly(dateOffset),
        time: timeOnly(9 + (a * 2), 30 * a),
        status,
      });
    }
  }

  for (let u = 15; u < 20; u++) {
    apptIdx++;
    const hIdx = u % 10;
    appointments.push({
      id: `seed-appt-${String(apptIdx).padStart(3, "0")}`,
      user: users[u].id,
      hospital: hospitals[hIdx].id,
      date: dateOnly(5 + (u - 15)),
      time: timeOnly(14, 0),
      status: "BOOKED",
    });
  }

  for (const appt of appointments) {
    await upsertAppointment(appt, appt.user, appt.hospital);
  }

  // ───────── 6. Completed donations (20+) + Blood units (20+) ─────────
  const donations = [];
  let donIdx = 0;

  // Completed appointments → completed donations
  const completedAppts = appointments.filter((a) => a.status === "COMPLETED");
  for (const appt of completedAppts) {
    donIdx++;
    const user = users.find((u) => u.id === appt.user);
    donations.push({
      id: `seed-don-${String(donIdx).padStart(3, "0")}`,
      userId: appt.user,
      hospitalId: appt.hospital,
      appointmentId: appt.id,
      date: appt.date,
      bloodGroup: user.bloodGroup,
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(
        Math.floor((appt.date.getTime() - now.getTime()) / 86400000),
        11,
        0,
      ),
    });
  }

  // Additional standalone donations for users who haven't donated yet
  for (let uIdx = 0; uIdx < 20 && donIdx < 30; uIdx++) {
    const alreadyHasDonation = donations.some((d) => d.userId === users[uIdx].id);
    if (alreadyHasDonation) continue;
    donIdx++;
    const hIdx = uIdx % 10;
    donations.push({
      id: `seed-don-${String(donIdx).padStart(3, "0")}`,
      userId: users[uIdx].id,
      hospitalId: hospitals[hIdx].id,
      date: dateOnly(-(donIdx * 2)),
      bloodGroup: users[uIdx].bloodGroup,
      volume: 450,
      status: "COMPLETED",
      createdAt: isoDateTime(-(donIdx * 2), 10, 0),
    });
  }

  for (const d of donations) {
    await upsertDonation(d, d.userId, d.hospitalId);
  }

  // Blood units from donations (42-day shelf life, matching donation.service.js)
  const bloodUnits = [];
  let unitIdx = 0;

  for (const d of donations) {
    const unitsPerDonation = d.id.endsWith("001") || d.id.endsWith("002") ? 2 : 1;
    for (let u = 0; u < unitsPerDonation; u++) {
      unitIdx++;
      const componentType = u === 0 ? "Whole Blood" : u === 1 ? "Plasma" : "Platelets";
      const volume = componentType === "Platelets" ? 250 : componentType === "Plasma" ? 200 : 450;
      const statuses = ["AVAILABLE", "RESERVED", "USED", "EXPIRED"];
      const status = statuses[unitIdx % statuses.length];
      const expiryOffset = status === "EXPIRED" ? -5 : 30 + (unitIdx % 15);
      bloodUnits.push({
        id: `seed-unit-${String(unitIdx).padStart(3, "0")}`,
        donationId: d.id,
        donorId: d.userId,
        hospitalId: d.hospitalId,
        bloodGroup: d.bloodGroup,
        componentType,
        collectionOffset: -(donIdx * 2),
        expiryOffset,
        volume,
        storageLocation: status === "EXPIRED" ? "Quarantine - Shelf 1" : `Cold Room - Shelf ${(unitIdx % 5) + 1}`,
        currentStatus: status,
      });
    }
  }

  for (const bu of bloodUnits) {
    await upsertBloodUnit(
      {
        ...bu,
        collectionDate: dateOnly(bu.collectionOffset),
        expirationDate: dateOnly(bu.expiryOffset),
      },
      bu.donorId,
      bu.hospitalId,
    );
  }

  // ───────── 7. Blood requests (18) across multiple hospitals ─────────
  const requestStatuses = ["OPEN", "FULFILLED", "CANCELLED", "FAILED"];
  const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const priorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
  const requests = [];
  let reqIdx = 0;

  for (let r = 0; r < 18; r++) {
    reqIdx++;
    const hIdx = r % 10;
    const status = requestStatuses[r % requestStatuses.length];
    const bg = bloodGroups[r % bloodGroups.length];
    requests.push({
      id: `seed-req-${String(reqIdx).padStart(3, "0")}`,
      hospitalId: hospitals[hIdx].id,
      bloodGroup: bg,
      unitsRequired: 1 + (r % 4),
      priority: priorities[r % priorities.length],
      reason: `Blood request ${reqIdx} for ${bg} - ${r % 2 === 0 ? "emergency surgery" : "routine transfusion"}`,
      status,
      createdAt: isoDateTime(-(reqIdx * 2), 9, 0),
    });
  }

  for (const req of requests) {
    await upsertBloodRequest(req, req.hospitalId);
  }

  // ───────── 8. Offers (responses) - multiple per open request ─────────
  let respIdx = 0;
  const acceptedResponses = [];

  for (const req of requests) {
    if (req.status !== "OPEN") continue;

    const respondingHospitals = hospitals.filter((h) => h.id !== req.hospitalId).slice(0, 3);

    for (const rh of respondingHospitals) {
      respIdx++;
      const status = respIdx % 3 === 0 ? "REJECTED" : "ACCEPTED";
      await upsertResponse(
        {
          id: `seed-resp-${String(respIdx).padStart(3, "0")}`,
          status,
          notes: status === "ACCEPTED" ? "Units available and ready for dispatch." : "Unable to fulfill at this time.",
        },
        req.id,
        rh.id,
      );

      if (status === "ACCEPTED") {
        acceptedResponses.push({ requestId: req.id, hospitalId: rh.id, requestingHospitalId: req.hospitalId });
      }
    }
  }

  // ───────── 9. Blood transfers (5+) ─────────
  let transferIdx = 0;
  const transferUnits = [];

  for (let t = 0; t < Math.min(5, acceptedResponses.length); t++) {
    transferIdx++;
    const ar = acceptedResponses[t];
    const req = requests.find((r) => r.id === ar.requestId);
    const status = ["PENDING", "DISPATCHED", "RECEIVED", "COMPLETED", "CANCELLED"][t % 5];
    const dispatchedAt = status !== "PENDING" ? isoDateTime(-2, 10, 0) : null;
    const receivedAt = ["RECEIVED", "COMPLETED"].includes(status) ? isoDateTime(-1, 14, 0) : null;
    const completedAt = status === "COMPLETED" ? isoDateTime(-1, 15, 0) : null;

    const sourceUnits = bloodUnits.filter(
      (bu) => bu.hospitalId === ar.hospitalId && bu.bloodGroup === req.bloodGroup,
    );

    const unitsForTransfer = sourceUnits.slice(0, req.unitsRequired);

    for (let u = 0; u < unitsForTransfer.length; u++) {
      const unitStatus = u === 0 ? "RESERVED" : u === 1 ? "TRANSFERRED" : "USED";
      await prisma.bloodUnit.update({
        where: { id: unitsForTransfer[u].id },
        data: { currentStatus: unitStatus },
      });
      transferUnits.push({ transferId: `seed-transfer-${String(transferIdx).padStart(3, "0")}`, bloodUnitId: unitsForTransfer[u].id });
    }

    await upsertTransfer(
      {
        id: `seed-transfer-${String(transferIdx).padStart(3, "0")}`,
        requestId: ar.requestId,
        sourceHospitalId: ar.hospitalId,
        destinationHospitalId: ar.requestingHospitalId,
        unitsTransferred: unitsForTransfer.length,
        status,
        dispatchedAt,
        receivedAt,
        completedAt,
        notes: `Blood transfer ${transferIdx} for ${req.bloodGroup} units.`,
        createdAt: isoDateTime(-(transferIdx * 3), 8, 0),
      },
      ar.requestId,
      ar.hospitalId,
      ar.requestingHospitalId,
    );
  }

  for (const tu of transferUnits) {
    await upsertTransferUnit(tu.transferId, tu.bloodUnitId);
  }

  // ───────── 11. Notifications ─────────
  // Campaign registration notifications for each registration
  for (const { user: uIdx, camp: cIdx } of regAssignments) {
    if (uIdx >= users.length || cIdx >= campaigns.length) continue;
    await prisma.notification.create({
      data: {
        userId: users[uIdx].id,
        title: "Campaign Registration Confirmed",
        message: `You are registered for ${campaigns[cIdx].campName}.`,
        type: "CAMPAIGN_REGISTERED",
        priority: "MEDIUM",
        status: "SENT",
        isRead: false,
      },
    });
  }

  // Donation completion notifications for each completed donation
  for (const d of donations) {
    await prisma.notification.create({
      data: {
        userId: d.userId,
        hospitalId: d.hospitalId,
        title: "Donation Completed",
        message: `Thank you for your ${d.bloodGroup} blood donation of ${d.volume}ml.`,
        type: "DONATION_COMPLETED",
        priority: "HIGH",
        status: "SENT",
        isRead: false,
      },
    });
  }

  // Blood request notifications for each request
  for (const req of requests) {
    await prisma.notification.create({
      data: {
        hospitalId: req.hospitalId,
        title: "Blood Request Created",
        message: `New blood request for ${req.bloodGroup} (${req.unitsRequired} unit(s)) - ${req.reason}.`,
        type: "EMERGENCY_REQUEST",
        priority: req.priority === "CRITICAL" ? "CRITICAL" : "HIGH",
        status: "SENT",
        isRead: false,
      },
    });
  }

  // Transfer notifications for each transfer
  for (let t = 0; t < Math.min(5, acceptedResponses.length); t++) {
    const ar = acceptedResponses[t];
    await prisma.notification.create({
      data: {
        hospitalId: ar.sourceHospitalId,
        title: "Blood Transfer Dispatched",
        message: `Blood transfer for ${ar.bloodGroup} dispatched to ${ar.requestingHospitalId}.`,
        type: "TRANSFER_DISPATCHED",
        priority: "MEDIUM",
        status: "SENT",
        isRead: false,
      },
    });
    await prisma.notification.create({
      data: {
        hospitalId: ar.requestingHospitalId,
        title: "Blood Transfer Received",
        message: `Incoming blood transfer for ${ar.bloodGroup} from ${ar.sourceHospitalId}.`,
        type: "TRANSFER_RECEIVED",
        priority: "MEDIUM",
        status: "SENT",
        isRead: false,
      },
    });
  }

  // ───────── 12. Verification ─────────
  const counts = {
    users: await prisma.user.count({ where: { role: "USER" } }),
    hospitals: await prisma.hospital.count({ where: { role: "HOSPITAL" } }),
    campaigns: await prisma.campaign.count(),
    registrations: await prisma.campaignRegistration.count(),
    appointments: await prisma.appointment.count(),
    donations: await prisma.donation.count(),
    bloodUnits: await prisma.bloodUnit.count(),
    bloodRequests: await prisma.bloodRequest.count(),
    responses: await prisma.bloodRequestResponse.count(),
    transfers: await prisma.bloodTransfer.count(),
    transferUnits: await prisma.transferBloodUnit.count(),
    notifications: await prisma.notification.count(),
  };

  console.log("═════════════════════════════════════════════════════════════════");
  console.log("  CRUOR DEMO SEED - COMPLETE");
  console.log("═════════════════════════════════════════════════════════════════");
  console.log(`  Donor users:        ${counts.users} (target: 20)`);
  console.log(`  Hospitals:          ${counts.hospitals} (target: 10)`);
  console.log(`  Campaigns:          ${counts.campaigns} (target: 30)`);
  console.log(`  Registrations:      ${counts.registrations}`);
  console.log(`  Appointments:       ${counts.appointments} (target: 30+)`);
  console.log(`  Donations:          ${counts.donations} (target: 20+)`);
  console.log(`  Blood units:        ${counts.bloodUnits} (target: 20+)`);
  console.log(`  Blood requests:     ${counts.bloodRequests} (target: 15-20)`);
  console.log(`  Responses/offers:   ${counts.responses}`);
  console.log(`  Transfers:          ${counts.transfers} (target: 5+)`);
  console.log(`  Transfer units:     ${counts.transferUnits}`);
  console.log(`  Notifications:      ${counts.notifications}`);
  console.log("═════════════════════════════════════════════════════════════════");
  console.log(`  Donor login:    seed-user-01@cruor.app / ${DONOR_PASSWORD}`);
  console.log(`  Hospital login: seed-hospital-01@cruor.app / ${HOSPITAL_PASSWORD}`);
  console.log("═════════════════════════════════════════════════════════════════");
}

async function run() {
  try {
    await main();
  } catch (error) {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

run();

import swaggerJsDoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const options: swaggerJsDoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Cruor Blood Donation & Hospital Coordination API",
      version: "1.0.0",
      description:
        "A complete blood donation and inter-hospital coordination platform API",
      contact: {
        name: "Cruor Project",
        email: "support@cruor.local",
      },
    },
    servers: [
      {
        url: "http://localhost:3000",
        description: "Development server",
      },
    ],
    tags: [
      {
        name: "Authentication",
        description: "Auth endpoints - user/hospital signup, login, logout, refresh",
      },
      {
        name: "Appointments",
        description: "Donation appointment management",
      },
      {
        name: "Campaigns",
        description: "Donation campaign management",
      },
      {
        name: "Donations",
        description: "Donation recording and history",
      },
      {
        name: "Blood Units",
        description: "Inventory management and status tracking",
      },
      {
        name: "Blood Requests",
        description: "Inter-hospital blood request system",
      },
      {
        name: "Transfers",
        description: "Blood transfer between hospitals",
      },
      {
        name: "Notifications",
        description: "In-app and email notifications",
      },
      {
        name: "Authentication",
        description: "Auth endpoints - user/hospital signup, login, logout, refresh",
      },
    ],
  },
  apis: ["./src/modules/**/*.route.js", "./src/modules/**/*.controller.js"],
};

const specs = swaggerJsDoc(options);

export default swaggerUi.setup(specs);
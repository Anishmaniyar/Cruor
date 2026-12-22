import pino from "pino";
import { config } from "../config/env.js";

const isDevelopment = config.env === "development";

export const logger = pino({
  name: "cruor",
  level: config.level,

  base: {
    service: "cruor",
    environment: config.env ?? "development",
  },

  redact: {
    paths: [
      "password",
      "passwordHash",
      "newPassword",
      "oldPassword",
      "currentPassword",
      "confirmPassword",
      "token",
      "accessToken",
      "refreshToken",
      "tokenHash",
      "refreshTokenHash",
      "secret",
      "apiKey",
      "authorization",
      "cookie",
      "set-cookie",
      "headers.authorization",
      "headers.cookie",
      "headers['set-cookie']",
      "res.headers['set-cookie']",
      "payload.password",
      "payload.passwordHash",
      "payload.token",
      "payload.secret",
      "payload.email",
      "payload.phone",
      "body.password",
      "body.newPassword",
      "body.oldPassword",
      "body.currentPassword",
      "body.email",
      "body.phoneNo",
    ],
    censor: "[REDACTED]",
  },

  ...(isDevelopment && {
    transport: {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    },
  }),
});

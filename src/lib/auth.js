import "server-only";

import { cookies } from "next/headers";

import prisma from "@/lib/prisma";

import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "crypto";
import { promisify } from "util";

const scrypt = promisify(scryptCallback);

export const SESSION_COOKIE_NAME = "pitakwa_session";

const SESSION_DURATION_MS =
  1000 * 60 * 60 * 24 * 30;

const SCRYPT_KEY_LENGTH = 64;

export async function hashPassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 8
  ) {
    throw new Error(
      "Password must contain at least 8 characters."
    );
  }

  const salt = randomBytes(16).toString("hex");

  const derivedKey = await scrypt(
    password,
    salt,
    SCRYPT_KEY_LENGTH
  );

  return `${salt}:${Buffer.from(derivedKey).toString("hex")}`;
}

export async function verifyPassword(
  password,
  storedHash
) {
  if (
    typeof password !== "string" ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  const parts = storedHash.split(":");

  if (parts.length !== 2) {
    return false;
  }

  const [salt, storedKeyHex] = parts;

  if (!salt || !storedKeyHex) {
    return false;
  }

  let storedKey;

  try {
    storedKey = Buffer.from(storedKeyHex, "hex");
  } catch {
    return false;
  }

  if (storedKey.length !== SCRYPT_KEY_LENGTH) {
    return false;
  }

  const derivedKey = Buffer.from(
    await scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH
    )
  );

  if (derivedKey.length !== storedKey.length) {
    return false;
  }

  return timingSafeEqual(
    derivedKey,
    storedKey
  );
}

export function createSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function getSessionExpiry() {
  return new Date(
    Date.now() + SESSION_DURATION_MS
  );
}

export function getSessionCookieOptions(
  expires
) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  };
}

export function getExpiredSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  };
}
export async function getCurrentUser() {
  const cookieStore = await cookies();

  const token =
    cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const tokenHash = hashSessionToken(token);

  const session = await prisma.session.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: {
        include: {
          driverProfile: true,
        },
      },
    },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt <= new Date()) {
    await prisma.session.delete({
      where: {
        id: session.id,
      },
    });

    return null;
  }

  const user = session.user;

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    driverProfile: user.driverProfile
      ? {
          id: user.driverProfile.id,
          driverCode: user.driverProfile.driverCode,
          licenseNumber:
            user.driverProfile.licenseNumber,
          onboardingStatus:
            user.driverProfile.onboardingStatus,
          verificationStatus:
            user.driverProfile.verificationStatus,
          availability:
            user.driverProfile.availability,
        }
      : null,
  };
}

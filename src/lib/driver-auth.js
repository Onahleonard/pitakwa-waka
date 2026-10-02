import "server-only";

import { cookies } from "next/headers";

import prisma from "@/lib/prisma";
import {
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function getAuthenticatedDriver() {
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
  const driverProfile = user.driverProfile;

  if (
    user.role !== "DRIVER" ||
    user.status !== "ACTIVE" ||
    !driverProfile ||
    driverProfile.onboardingStatus !== "APPROVED" ||
    driverProfile.verificationStatus !== "APPROVED"
  ) {
    return null;
  }

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    driverProfile: {
      id: driverProfile.id,
      driverCode: driverProfile.driverCode,
      licenseNumber: driverProfile.licenseNumber,
      onboardingStatus:
        driverProfile.onboardingStatus,
      verificationStatus:
        driverProfile.verificationStatus,
      availability:
        driverProfile.availability,
    },
  };
}

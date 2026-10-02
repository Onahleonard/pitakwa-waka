import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import {
  createSessionToken,
  getSessionCookieOptions,
  getSessionExpiry,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";

export async function POST(request) {
  try {
    const body = await request.json();

    const identifier =
      typeof body.identifier === "string"
        ? body.identifier.trim()
        : "";

    const password = body.password;

    if (!identifier || typeof password !== "string") {
      return NextResponse.json(
        { error: "Identifier and password are required." },
        { status: 400 }
      );
    }

    const normalizedEmail = identifier.toLowerCase();
    const normalizedPhone = identifier.replace(/\s+/g, "");

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizedEmail },
          { phone: normalizedPhone },
          {
            driverProfile: {
              is: {
                driverCode: identifier,
              },
            },
          },
          {
            driverProfile: {
              is: {
                licenseNumber: identifier,
              },
            },
          },
        ],
      },
      include: {
        driverProfile: true,
      },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Account is not active." },
        { status: 403 }
      );
    }

    const validPassword = await verifyPassword(
      password,
      user.passwordHash
    );

    if (!validPassword) {
      return NextResponse.json(
        { error: "Invalid credentials." },
        { status: 401 }
      );
    }

    const sessionToken = createSessionToken();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = getSessionExpiry();

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const response = NextResponse.json({
      user: {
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
      },
    });

    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions(expiresAt)
    );

    return response;
  } catch (error) {
    console.error("LOGIN_ERROR", error);

    return NextResponse.json(
      { error: "Unable to authenticate." },
      { status: 500 }
    );
  }
}

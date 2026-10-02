import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import {
  getExpiredSessionCookieOptions,
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!token) {
      return NextResponse.json(
        { user: null },
        { status: 401 }
      );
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

    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.user.status !== "ACTIVE"
    ) {
      if (session) {
        await prisma.session.delete({
          where: {
            id: session.id,
          },
        });
      }

      const response = NextResponse.json(
        { user: null },
        { status: 401 }
      );

      response.cookies.set(
        SESSION_COOKIE_NAME,
        "",
        getExpiredSessionCookieOptions()
      );

      return response;
    }

    const user = session.user;

    return NextResponse.json({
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
  } catch (error) {
    console.error("SESSION_ERROR", error);

    return NextResponse.json(
      { error: "Unable to resolve session." },
      { status: 500 }
    );
  }
}

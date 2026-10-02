import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import {
  createSessionToken,
  getSessionCookieOptions,
  getSessionExpiry,
  hashPassword,
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

function normalizePhone(value) {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, "")
    : "";
}

function normalizeEmail(value) {
  if (typeof value !== "string") {
    return null;
  }

  const email = value.trim().toLowerCase();

  return email || null;
}

export async function POST(request) {
  try {
    const body = await request.json();

    const firstName =
      typeof body.firstName === "string"
        ? body.firstName.trim()
        : "";

    const lastName =
      typeof body.lastName === "string"
        ? body.lastName.trim()
        : "";

    const phone = normalizePhone(body.phone);
    const email = normalizeEmail(body.email);
    const password = body.password;

    if (!firstName || !lastName || !phone) {
      return NextResponse.json(
        {
          error:
            "First name, last name, and phone are required.",
        },
        { status: 400 }
      );
    }

    if (
      typeof password !== "string" ||
      password.length < 8
    ) {
      return NextResponse.json(
        {
          error:
            "Password must contain at least 8 characters.",
        },
        { status: 400 }
      );
    }

    const duplicateFilters = [{ phone }];

    if (email) {
      duplicateFilters.push({ email });
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: duplicateFilters,
      },
      select: {
        id: true,
        phone: true,
        email: true,
      },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          error:
            "An account already exists with that phone or email.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const sessionToken = createSessionToken();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = getSessionExpiry();

    const user = await prisma.$transaction(
      async (tx) => {
        const createdUser = await tx.user.create({
          data: {
            firstName,
            lastName,
            phone,
            email,
            passwordHash,
            role: "RIDER",
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            role: true,
            status: true,
            createdAt: true,
          },
        });

        await tx.session.create({
          data: {
            userId: createdUser.id,
            tokenHash,
            expiresAt,
          },
        });

        return createdUser;
      }
    );

    const response = NextResponse.json(
      { user },
      { status: 201 }
    );

    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      getSessionCookieOptions(expiresAt)
    );

    return response;
  } catch (error) {
    console.error("REGISTER_ERROR", error);

    return NextResponse.json(
      { error: "Unable to create account." },
      { status: 500 }
    );
  }
}

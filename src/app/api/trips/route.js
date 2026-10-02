import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

function unauthorized() {
  return NextResponse.json(
    { error: "Authentication required." },
    { status: 401 }
  );
}

function forbidden() {
  return NextResponse.json(
    { error: "Rider access required." },
    { status: 403 }
  );
}

function badRequest(message) {
  return NextResponse.json(
    { error: message },
    { status: 400 }
  );
}

function serializeTrip(trip) {
  return {
    id: trip.id,
    riderId: trip.riderId,
    driverId: trip.driverId,
    driverName: trip.driverName,
    vehicleModel: trip.vehicleModel,
    licensePlate: trip.licensePlate,
    pickupLocation: trip.pickupLocation,
    pickupLatitude: trip.pickupLatitude,
    pickupLongitude: trip.pickupLongitude,
    dropoffLocation: trip.dropoffLocation,
    dropoffLatitude: trip.dropoffLatitude,
    dropoffLongitude: trip.dropoffLongitude,
    estimatedMins: trip.estimatedMins,
    distanceKm: trip.distanceKm,
    totalFare: trip.totalFare,
    status: trip.status,
    requestedAt: trip.requestedAt,
    acceptedAt: trip.acceptedAt,
    startedAt: trip.startedAt,
    completedAt: trip.completedAt,
    cancelledAt: trip.cancelledAt,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
  };
}

async function requireRider() {
  const user = await getCurrentUser();

  if (!user) {
    return {
      error: unauthorized(),
      user: null,
    };
  }

  if (user.status !== "ACTIVE") {
    return {
      error: NextResponse.json(
        { error: "Account is not active." },
        { status: 403 }
      ),
      user: null,
    };
  }

  if (user.role !== "RIDER") {
    return {
      error: forbidden(),
      user: null,
    };
  }

  return {
    error: null,
    user,
  };
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function parsePositiveNumber(value) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function parsePositiveInteger(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

export async function GET(request) {
  try {
    const auth = await requireRider();

    if (auth.error) {
      return auth.error;
    }

    const { searchParams } = new URL(request.url);
    const tripId = normalizeText(searchParams.get("id"));

    if (tripId) {
      const trip = await prisma.trip.findFirst({
        where: {
          id: tripId,
          riderId: auth.user.id,
        },
      });

      if (!trip) {
        return NextResponse.json(
          { error: "Trip not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({
        trip: serializeTrip(trip),
      });
    }

    const trips = await prisma.trip.findMany({
      where: {
        riderId: auth.user.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 50,
    });

    return NextResponse.json({
      trips: trips.map(serializeTrip),
    });
  } catch (error) {
    console.error("TRIPS_GET_ERROR", error);

    return NextResponse.json(
      { error: "Unable to fetch trips." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const auth = await requireRider();

    if (auth.error) {
      return auth.error;
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return badRequest("Request body must be valid JSON.");
    }

    const pickupLocation = normalizeText(body.pickupLocation);
    const dropoffLocation = normalizeText(body.dropoffLocation);

    const distanceKm = parsePositiveNumber(body.distanceKm);
    const estimatedMins = parsePositiveInteger(body.estimatedMins);
    const totalFare = parsePositiveNumber(body.totalFare);

    if (!pickupLocation) {
      return badRequest("Pickup location is required.");
    }

    if (!dropoffLocation) {
      return badRequest("Dropoff location is required.");
    }

    if (pickupLocation.length > 250) {
      return badRequest("Pickup location is too long.");
    }

    if (dropoffLocation.length > 250) {
      return badRequest("Dropoff location is too long.");
    }

    if (distanceKm === null) {
      return badRequest("Distance must be a positive number.");
    }

    if (estimatedMins === null) {
      return badRequest(
        "Estimated minutes must be a positive integer."
      );
    }

    if (totalFare === null) {
      return badRequest("Total fare must be a positive number.");
    }

    const activeTrip = await prisma.trip.findFirst({
      where: {
        riderId: auth.user.id,
        status: {
          in: [
            "PENDING",
            "SEARCHING",
            "DRIVER_ASSIGNED",
            "DRIVER_ARRIVING",
            "IN_PROGRESS",
          ],
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (activeTrip) {
      return NextResponse.json(
        {
          error:
            "You already have an active trip. Complete or cancel it before booking another ride.",
          trip: serializeTrip(activeTrip),
        },
        { status: 409 }
      );
    }

    const trip = await prisma.trip.create({
      data: {
        riderId: auth.user.id,
        pickupLocation,
        dropoffLocation,
        distanceKm,
        estimatedMins,
        totalFare,
        status: "PENDING",
      },
    });

    return NextResponse.json(
      {
        trip: serializeTrip(trip),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("TRIPS_POST_ERROR", error);

    return NextResponse.json(
      { error: "Unable to create trip." },
      { status: 500 }
    );
  }
}

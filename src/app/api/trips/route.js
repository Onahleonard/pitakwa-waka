import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateFare } from "@/lib/pricing";

const ACTIVE_TRIP_STATUSES = [
  "PENDING",
  "SEARCHING",
  "DRIVER_ASSIGNED",
  "DRIVER_ARRIVING",
  "DRIVER_ARRIVED",
  "IN_PROGRESS",
];

const RIDER_CANCELLABLE_STATUSES = [
  "PENDING",
  "SEARCHING",
  "DRIVER_ASSIGNED",
  "DRIVER_ARRIVING",
  "DRIVER_ARRIVED",
];

function jsonError(message, status) {
  return NextResponse.json(
    { error: message },
    { status }
  );
}

function cleanText(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
}

function parsePositiveNumber(value) {
  const number = Number(value);

  if (!Number.isFinite(number) || number <= 0) {
    return null;
  }

  return number;
}

function serializeTrip(trip) {
  if (!trip) {
    return null;
  }

  return {
    id: trip.id,
    riderId: trip.riderId,
    driverId: trip.driverId,
    driverName: trip.driverName,
    vehicleModel: trip.vehicleModel,
    licensePlate: trip.licensePlate,
    status: trip.status,
    pickupLocation: trip.pickupLocation,
    dropoffLocation: trip.dropoffLocation,
    distanceKm: trip.distanceKm,
    estimatedMins: trip.estimatedMins,
    totalFare: trip.totalFare,
    createdAt: trip.createdAt,
    acceptedAt: trip.acceptedAt,
    startedAt: trip.startedAt,
    completedAt: trip.completedAt,
    cancelledAt: trip.cancelledAt,
  };
}

async function requireRider() {
  const user = await getCurrentUser();

  if (!user) {
    return {
      error: jsonError(
        "Authentication required.",
        401
      ),
    };
  }

  if (
    user.role !== "RIDER" ||
    user.status !== "ACTIVE"
  ) {
    return {
      error: jsonError(
        "Rider access required.",
        403
      ),
    };
  }

  return { user };
}

async function getActiveTrip(riderId) {
  return prisma.trip.findFirst({
    where: {
      riderId,
      status: {
        in: ACTIVE_TRIP_STATUSES,
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function GET() {
  try {
    const auth = await requireRider();

    if (auth.error) {
      return auth.error;
    }

    const [activeTrip, history] =
      await Promise.all([
        getActiveTrip(auth.user.id),

        prisma.trip.findMany({
          where: {
            riderId: auth.user.id,
            status: {
              in: [
                "COMPLETED",
                "CANCELLED",
              ],
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 20,
        }),
      ]);

    return NextResponse.json(
      {
        activeTrip: serializeTrip(activeTrip),
        history: history.map(serializeTrip),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Rider trip GET failed:",
      error
    );

    return jsonError(
      "Unable to load rider trips.",
      500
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
      return jsonError(
        "Invalid JSON body.",
        400
      );
    }

    const pickupLocation =
      cleanText(body.pickupLocation);

    const dropoffLocation =
      cleanText(body.dropoffLocation);

    const distanceKm =
      parsePositiveNumber(body.distanceKm);

    const estimatedMins =
      parsePositiveNumber(body.estimatedMins);

    if (!pickupLocation) {
      return jsonError(
        "Pickup location is required.",
        400
      );
    }

    if (!dropoffLocation) {
      return jsonError(
        "Drop-off location is required.",
        400
      );
    }

    if (distanceKm === null) {
      return jsonError(
        "Distance must be a positive number.",
        400
      );
    }

    if (estimatedMins === null) {
      return jsonError(
        "Estimated duration must be a positive number.",
        400
      );
    }

    const existing =
      await getActiveTrip(auth.user.id);

    if (existing) {
      return jsonError(
        "You already have an active trip. Complete or cancel it before booking another ride.",
        409
      );
    }

    /*
     * SECURITY:
     * Never trust totalFare supplied by the browser.
     * Fare is calculated here from server-owned pricing rules.
     */
    const pricing = calculateFare(
      distanceKm,
      estimatedMins
    );

    if (
      !pricing ||
      !Number.isFinite(
        Number(pricing.totalFare)
      ) ||
      Number(pricing.totalFare) <= 0
    ) {
      throw new Error(
        "Pricing module returned an invalid fare."
      );
    }

    const trip = await prisma.trip.create({
      data: {
        riderId: auth.user.id,
        status: "SEARCHING",
        pickupLocation,
        dropoffLocation,
        distanceKm,
        estimatedMins,
        totalFare: Number(
          pricing.totalFare
        ),
      },
    });

    return NextResponse.json(
      {
        trip: serializeTrip(trip),
        pricing: {
          totalFare: Number(
            pricing.totalFare
          ),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Rider trip POST failed:",
      error
    );

    return jsonError(
      "Unable to create trip.",
      500
    );
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireRider();

    if (auth.error) {
      return auth.error;
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError(
        "Invalid JSON body.",
        400
      );
    }

    const tripId = cleanText(body.tripId);
    const action = cleanText(
      body.action
    ).toLowerCase();

    if (!tripId) {
      return jsonError(
        "Trip ID is required.",
        400
      );
    }

    if (action !== "cancel") {
      return jsonError(
        "Unsupported rider trip action.",
        400
      );
    }

    const trip =
      await prisma.trip.findFirst({
        where: {
          id: tripId,
          riderId: auth.user.id,
        },
      });

    if (!trip) {
      return jsonError(
        "Trip not found.",
        404
      );
    }

    if (
      !RIDER_CANCELLABLE_STATUSES.includes(
        trip.status
      )
    ) {
      return jsonError(
        "This trip can no longer be cancelled by the rider.",
        409
      );
    }

    /*
     * updateMany gives us a database-level status guard.
     * If a driver advances the trip between our read and write,
     * cancellation will fail rather than overwrite that state.
     */
    const result =
      await prisma.trip.updateMany({
        where: {
          id: trip.id,
          riderId: auth.user.id,
          status: {
            in: RIDER_CANCELLABLE_STATUSES,
          },
        },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
        },
      });

    if (result.count !== 1) {
      return jsonError(
        "Trip state changed before cancellation could be completed.",
        409
      );
    }

    const cancelledTrip =
      await prisma.trip.findUnique({
        where: {
          id: trip.id,
        },
      });

    return NextResponse.json(
      {
        trip: serializeTrip(
          cancelledTrip
        ),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Rider trip PATCH failed:",
      error
    );

    return jsonError(
      "Unable to update trip.",
      500
    );
  }
}

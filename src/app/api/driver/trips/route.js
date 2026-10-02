import { NextResponse } from "next/server";

import prisma from "@/lib/prisma";
import { getAuthenticatedDriver } from "@/lib/driver-auth";

const ACTIVE_DRIVER_STATUSES = [
  "DRIVER_ASSIGNED",
  "DRIVER_ARRIVING",
  "DRIVER_ARRIVED",
  "IN_PROGRESS",
];

const AVAILABLE_REQUEST_STATUSES = [
  "PENDING",
  "SEARCHING",
];

function unauthorized() {
  return NextResponse.json(
    { error: "Authorized driver access required." },
    { status: 401 }
  );
}

function badRequest(message) {
  return NextResponse.json(
    { error: message },
    { status: 400 }
  );
}

function conflict(message, trip = null) {
  return NextResponse.json(
    {
      error: message,
      ...(trip ? { trip: serializeTrip(trip) } : {}),
    },
    { status: 409 }
  );
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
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

async function requireDriver() {
  const driver = await getAuthenticatedDriver();

  if (!driver) {
    return {
      error: unauthorized(),
      driver: null,
    };
  }

  return {
    error: null,
    driver,
  };
}

async function getActiveDriverTrip(driverId) {
  return prisma.trip.findFirst({
    where: {
      driverId,
      status: {
        in: ACTIVE_DRIVER_STATUSES,
      },
    },
    orderBy: {
      acceptedAt: "desc",
    },
  });
}

async function getAvailableTrip() {
  return prisma.trip.findFirst({
    where: {
      driverId: null,
      status: {
        in: AVAILABLE_REQUEST_STATUSES,
      },
    },
    orderBy: {
      requestedAt: "asc",
    },
  });
}

async function getActiveVehicle(driverId) {
  return prisma.vehicle.findFirst({
    where: {
      driverId,
      active: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });
}

export async function GET() {
  try {
    const auth = await requireDriver();

    if (auth.error) {
      return auth.error;
    }

    const driverProfile = auth.driver.driverProfile;

    const activeTrip = await getActiveDriverTrip(
      driverProfile.id
    );

    if (activeTrip) {
      return NextResponse.json({
        mode: "active",
        availability: driverProfile.availability,
        trip: serializeTrip(activeTrip),
      });
    }

    if (driverProfile.availability === "BUSY") {
      await prisma.driverProfile.update({
        where: {
          id: driverProfile.id,
        },
        data: {
          availability: "ONLINE",
        },
      });
    }

    const availableTrip = await getAvailableTrip();

    return NextResponse.json({
      mode: availableTrip ? "request" : "waiting",
      availability:
        driverProfile.availability === "OFFLINE"
          ? "OFFLINE"
          : "ONLINE",
      trip: availableTrip
        ? serializeTrip(availableTrip)
        : null,
    });
  } catch (error) {
    console.error("DRIVER_TRIPS_GET_ERROR", error);

    return NextResponse.json(
      { error: "Unable to load driver dispatch." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireDriver();

    if (auth.error) {
      return auth.error;
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return badRequest(
        "Request body must be valid JSON."
      );
    }

    const action = normalizeText(body.action).toLowerCase();
    const tripId = normalizeText(body.tripId);

    if (!action) {
      return badRequest("Driver action is required.");
    }

    const driverProfile = auth.driver.driverProfile;

    if (action === "go-online") {
      const activeTrip = await getActiveDriverTrip(
        driverProfile.id
      );

      await prisma.driverProfile.update({
        where: {
          id: driverProfile.id,
        },
        data: {
          availability: activeTrip
            ? "BUSY"
            : "ONLINE",
        },
      });

      return NextResponse.json({
        ok: true,
        availability: activeTrip
          ? "BUSY"
          : "ONLINE",
        trip: activeTrip
          ? serializeTrip(activeTrip)
          : null,
      });
    }

    if (action === "go-offline") {
      const activeTrip = await getActiveDriverTrip(
        driverProfile.id
      );

      if (activeTrip) {
        return conflict(
          "You cannot go offline while a trip is active.",
          activeTrip
        );
      }

      await prisma.driverProfile.update({
        where: {
          id: driverProfile.id,
        },
        data: {
          availability: "OFFLINE",
        },
      });

      return NextResponse.json({
        ok: true,
        availability: "OFFLINE",
      });
    }

    if (!tripId) {
      return badRequest(
        "Trip ID is required for this driver action."
      );
    }

    if (action === "accept") {
      if (driverProfile.availability === "OFFLINE") {
        return conflict(
          "Go online before accepting a trip."
        );
      }

      const existingActiveTrip =
        await getActiveDriverTrip(driverProfile.id);

      if (existingActiveTrip) {
        return conflict(
          "You already have an active trip.",
          existingActiveTrip
        );
      }

      const vehicle = await getActiveVehicle(
        driverProfile.id
      );

      const driverName = [
        auth.driver.firstName,
        auth.driver.lastName,
      ]
        .filter(Boolean)
        .join(" ");

      const vehicleModel = vehicle
        ? [vehicle.make, vehicle.model]
            .filter(Boolean)
            .join(" ")
        : null;

      const acceptedAt = new Date();

      const result = await prisma.$transaction(
        async (tx) => {
          const claimed = await tx.trip.updateMany({
            where: {
              id: tripId,
              driverId: null,
              status: {
                in: AVAILABLE_REQUEST_STATUSES,
              },
            },
            data: {
              driverId: driverProfile.id,
              driverName: driverName || null,
              vehicleModel,
              licensePlate:
                vehicle?.plateNumber || null,
              status: "DRIVER_ASSIGNED",
              acceptedAt,
            },
          });

          if (claimed.count !== 1) {
            return null;
          }

          await tx.driverProfile.update({
            where: {
              id: driverProfile.id,
            },
            data: {
              availability: "BUSY",
            },
          });

          return tx.trip.findUnique({
            where: {
              id: tripId,
            },
          });
        }
      );

      if (!result) {
        return conflict(
          "This trip is no longer available."
        );
      }

      return NextResponse.json({
        ok: true,
        trip: serializeTrip(result),
      });
    }

    const trip = await prisma.trip.findFirst({
      where: {
        id: tripId,
        driverId: driverProfile.id,
      },
    });

    if (!trip) {
      return NextResponse.json(
        { error: "Assigned trip not found." },
        { status: 404 }
      );
    }

    if (action === "arriving") {
      if (trip.status !== "DRIVER_ASSIGNED") {
        return conflict(
          "Trip must be assigned before starting pickup navigation.",
          trip
        );
      }

      const updated = await prisma.trip.update({
        where: {
          id: trip.id,
        },
        data: {
          status: "DRIVER_ARRIVING",
        },
      });

      return NextResponse.json({
        ok: true,
        trip: serializeTrip(updated),
      });
    }

    if (action === "arrived") {
      if (
        ![
          "DRIVER_ASSIGNED",
          "DRIVER_ARRIVING",
        ].includes(trip.status)
      ) {
        return conflict(
          "Trip is not ready to be marked arrived.",
          trip
        );
      }

      const updated = await prisma.trip.update({
        where: {
          id: trip.id,
        },
        data: {
          status: "DRIVER_ARRIVED",
        },
      });

      return NextResponse.json({
        ok: true,
        trip: serializeTrip(updated),
      });
    }

    if (action === "start") {
      if (trip.status !== "DRIVER_ARRIVED") {
        return conflict(
          "Driver must arrive before starting the trip.",
          trip
        );
      }

      const updated = await prisma.trip.update({
        where: {
          id: trip.id,
        },
        data: {
          status: "IN_PROGRESS",
          startedAt: new Date(),
        },
      });

      return NextResponse.json({
        ok: true,
        trip: serializeTrip(updated),
      });
    }

    if (action === "complete") {
      if (trip.status !== "IN_PROGRESS") {
        return conflict(
          "Only an in-progress trip can be completed.",
          trip
        );
      }

      const result = await prisma.$transaction(
        async (tx) => {
          const updated =
            await tx.trip.update({
              where: {
                id: trip.id,
              },
              data: {
                status: "COMPLETED",
                completedAt: new Date(),
              },
            });

          await tx.driverProfile.update({
            where: {
              id: driverProfile.id,
            },
            data: {
              availability: "ONLINE",
              totalTrips: {
                increment: 1,
              },
            },
          });

          return updated;
        }
      );

      return NextResponse.json({
        ok: true,
        trip: serializeTrip(result),
      });
    }

    return badRequest(
      "Unsupported driver action."
    );
  } catch (error) {
    console.error("DRIVER_TRIPS_PATCH_ERROR", error);

    return NextResponse.json(
      { error: "Unable to update driver trip." },
      { status: 500 }
    );
  }
}

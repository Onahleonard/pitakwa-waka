import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export async function GET() {
  try {
    const trips = await prisma.trip.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(trips);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch trips" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { pickupLocation, dropoffLocation, distanceKm, estimatedMins, totalFare } = body;

    const newTrip = await prisma.trip.create({
      data: {
        pickupLocation,
        dropoffLocation,
        distanceKm: parseFloat(distanceKm),
        estimatedMins: parseInt(estimatedMins),
        totalFare: parseFloat(totalFare),
        status: "PENDING",
      },
    });

    return NextResponse.json(newTrip, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create trip" }, { status: 500 });
  }
}

import { redirect } from "next/navigation";

import DriverDashboardClient from "./DriverDashboardClient";
import { getAuthenticatedDriver } from "@/lib/driver-auth";

export default async function DriverPage() {
  const driver = await getAuthenticatedDriver();

  if (!driver) {
    redirect("/driver/auth");
  }

  return <DriverDashboardClient />;
}

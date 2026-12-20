import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { getDashboardData } from "@/lib/queries";
import { DashboardClient } from "@/components/DashboardClient";

export const metadata = { title: "Student Dashboard | BorrowBox @ UVAS" };

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/dashboard");
  }
  if (user.role === "admin") {
    redirect("/admin");
  }

  const data = await getDashboardData(user.id);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <DashboardClient
        isVerified={user.isVerifiedStudent}
        userName={user.name}
        userImage={user.image}
        userProgram={user.degreeProgram}
        userDepartment={user.department}
        userRollNumber={user.rollNumber}
        stats={data.stats}
        incomingBookings={data.incomingBookings}
        myRentals={data.myRentals}
        myListings={data.myListings}
      />
    </div>
  );
}

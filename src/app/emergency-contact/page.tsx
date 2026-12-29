import { Suspense } from "react";
import { EmergencyContactForm } from "@/components/EmergencyContactForm";

export const metadata = {
  title: "Emergency Contact Info | Boyd Electric",
  description: "Complete and sign the Boyd Electric Emergency Contact Info form on your phone or computer.",
  robots: { index: false, follow: false },
};

export default function EmergencyContactPage() {
  return (
    <main className="page">
      <Suspense fallback={<div className="sheet"><p>Loading form…</p></div>}>
        <EmergencyContactForm />
      </Suspense>
    </main>
  );
}

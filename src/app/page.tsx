import { Suspense } from "react";
import { SignForm } from "@/components/SignForm";

export default function HomePage() {
  return (
    <main className="page">
      <Suspense fallback={<div className="sheet"><p>Loading form…</p></div>}>
        <SignForm />
      </Suspense>
    </main>
  );
}

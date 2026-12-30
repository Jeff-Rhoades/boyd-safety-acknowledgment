import { DoneConfirm } from "@/components/DoneConfirm";
import { parseDoneParams } from "@/lib/done";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Confirm Task Done | Boyd Electric",
  description: "Confirm that a Boyd Electric task is done.",
  robots: { index: false, follow: false },
};

export default async function DonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const parsed = parseDoneParams(params);
  return (
    <main className="page">
      <DoneConfirm parsed={parsed} />
    </main>
  );
}

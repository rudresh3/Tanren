import { Session } from "@/components/workout/session";

export const metadata = { title: "Workout session" };

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Session id={id} />;
}

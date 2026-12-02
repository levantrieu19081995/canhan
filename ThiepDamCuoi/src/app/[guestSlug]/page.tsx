import { notFound } from "next/navigation";

import { WeddingInvitation } from "@/components/WeddingInvitation";
import { getGuestBySlug } from "@/lib/server/guest-rsvp-store";

export const dynamic = "force-dynamic";

export default async function GuestInvitationPage({
  params,
}: {
  params: Promise<{ guestSlug: string }>;
}) {
  const { guestSlug } = await params;
  const guest = await getGuestBySlug(guestSlug);
  if (!guest) notFound();

  return <WeddingInvitation guest={guest} />;
}

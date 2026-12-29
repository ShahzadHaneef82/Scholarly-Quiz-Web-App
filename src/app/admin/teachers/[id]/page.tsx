import { redirect } from "next/navigation";

type Search = {
  success?: string;
  error?: string;
};

export default async function TeacherPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const messages = new URLSearchParams();

  if (query.success) messages.set("success", query.success);
  if (query.error) messages.set("error", query.error);

  const suffix = messages.toString() ? `?${messages.toString()}` : "";
  redirect(`/admin/teachers/${id}/edit${suffix}`);
}

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * «Fikr» ekran rasmi (0100) — faqat shikoyatlarni ko'ra oladigan adminga. Kim ko'ra olishini baza hal qiladi: yo'l
 * foydalanuvchining o'z sessiyasi bilan o'qiladi (RLS: reports.view, ikki bosqichli kirish). Rasm yopiq bucket'da —
 * server kaliti bilan olinib, keshlanmasdan beriladi (ommaviy havola yo'q).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response(null, { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.from("feedback").select("shot_path").eq("id", id).maybeSingle();
  if (!data?.shot_path) return new Response(null, { status: 404 });
  const { data: file, error } = await createAdminClient().storage.from("feedback").download(data.shot_path);
  if (error || !file) return new Response(null, { status: 404 });
  return new Response(file, {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
    },
  });
}

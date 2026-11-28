import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// Upload image to Supabase Storage and return public URL
export async function POST(request: Request) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, WebP, and AVIF images are allowed" },
        { status: 400 }
      );
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: "File size must not exceed 5MB" },
        { status: 400 }
      );
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    // Generate unique filename to prevent path traversal and collisions
    const crypto = await import("crypto");
    const uniqueName = `${crypto.randomUUID()}.${ext}`;
    const path = `products/${uniqueName}`;

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const adminDb = createAdminSupabaseClient();
    const { error: uploadErr } = await adminDb.storage
      .from("product-images")
      .upload(path, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      console.error("[Upload] Storage error:", uploadErr.message);
      return NextResponse.json({ error: "Failed to upload image" }, { status: 500 });
    }

    const {
      data: { publicUrl },
    } = adminDb.storage.from("product-images").getPublicUrl(path);

    return NextResponse.json({ url: publicUrl, path });
  } catch (err) {
    console.error("[Upload] Unexpected error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

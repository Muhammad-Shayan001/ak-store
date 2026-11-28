import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { productSchema } from "@/lib/validations/schemas";
import { logAdminAction } from "@/services/admin-logger";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { z } from "zod";

// GET /api/admin/products — paginated list with filters
export async function GET(request: Request) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const categoryId = searchParams.get("category_id") || "";
  const filter = searchParams.get("filter") || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = 20;

  const adminDb = createAdminSupabaseClient();
  let query = adminDb
    .from("products")
    .select(
      `*, category:categories!products_category_id_fkey(id, name, slug), images:product_images(id, url, sort_order)`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (search) {
    query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
  }
  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }
  if (filter === "low_stock") {
    // Can't directly compare two columns in Supabase PostgREST, so just fetch and filter
    // For large datasets, use a DB view/function instead
  }
  if (filter === "inactive") {
    query = query.eq("is_active", false);
  } else if (filter === "archived") {
    query = query.eq("is_archived", true);
  } else {
    query = query.eq("is_archived", false);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }

  let products = data ?? [];
  if (filter === "low_stock") {
    products = products.filter(
      (p) => p.stock_quantity <= p.low_stock_threshold
    );
  }

  return NextResponse.json({ products, total: count ?? 0, page, pageSize });
}

// POST /api/admin/products — create new product
export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const { images, variants, ...productData } = parsed.data;
    const adminDb = createAdminSupabaseClient();

    const { data: product, error: productErr } = await adminDb
      .from("products")
      .insert({
        ...productData,
        name: sanitizeText(productData.name),
        description: sanitizeText(productData.description ?? ""),
        slug: sanitizeText(productData.slug),
        sku: sanitizeText(productData.sku),
        sale_price: productData.sale_price ?? null,
        category_id: productData.category_id ?? null,
        subcategory_id: productData.subcategory_id ?? null,
      })
      .select()
      .single();

    if (productErr || !product) {
      if (productErr?.code === "23505") {
        return NextResponse.json(
          { error: "A product with this slug or SKU already exists" },
          { status: 400 }
        );
      }
      return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
    }

    // Insert images
    if (images.length > 0) {
      await adminDb.from("product_images").insert(
        images.map((img, idx) => ({
          product_id: product.id,
          url: img.url,
          alt_text: sanitizeText(img.alt_text ?? ""),
          sort_order: img.sort_order ?? idx,
        }))
      );
    }

    // Insert variants
    if (variants.length > 0) {
      await adminDb.from("product_variants").insert(
        variants.map((v) => ({
          product_id: product.id,
          name: sanitizeText(v.name),
          value: sanitizeText(v.value),
          variant_type: v.variant_type,
          price_adjustment: v.price_adjustment ?? 0,
          stock_quantity: v.stock_quantity,
          sku_suffix: sanitizeText(v.sku_suffix ?? ""),
          is_active: v.is_active ?? true,
        }))
      );
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "CREATE_PRODUCT",
      entityType: "product",
      entityId: product.id,
      details: { name: product.name, sku: product.sku },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("[Admin Products POST]", err);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

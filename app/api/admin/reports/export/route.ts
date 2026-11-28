import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";

// GET /api/admin/reports/export?type=orders|products
export async function GET(request: Request) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "orders";

  const adminDb = createAdminSupabaseClient();

  if (type === "orders") {
    const { data: orders } = await adminDb
      .from("orders")
      .select("order_number, customer_name, customer_phone, shipping_city, status, payment_method, subtotal, discount_amount, shipping_fee, total, coupon_code, created_at")
      .order("created_at", { ascending: false })
      .limit(10000);

    const headers = [
      "Order Number", "Customer Name", "Phone", "City", "Status",
      "Payment", "Subtotal", "Discount", "Shipping", "Total", "Coupon", "Date",
    ];

    const rows = (orders ?? []).map((o) => [
      o.order_number,
      o.customer_name,
      o.customer_phone,
      o.shipping_city,
      o.status,
      o.payment_method,
      o.subtotal,
      o.discount_amount,
      o.shipping_fee,
      o.total,
      o.coupon_code ?? "",
      new Date(o.created_at).toLocaleDateString("en-GB"),
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="orders-${Date.now()}.csv"`,
      },
    });
  }

  if (type === "products") {
    const { data: products } = await adminDb
      .from("products")
      .select("name, sku, price, sale_price, stock_quantity, sales_count, is_active, is_archived, created_at")
      .order("sales_count", { ascending: false })
      .limit(10000);

    const headers = ["Name", "SKU", "Price", "Sale Price", "Stock", "Sales", "Active", "Archived", "Created"];
    const rows = (products ?? []).map((p) => [
      p.name, p.sku, p.price, p.sale_price ?? "", p.stock_quantity,
      p.sales_count, p.is_active ? "Yes" : "No",
      p.is_archived ? "Yes" : "No",
      new Date(p.created_at).toLocaleDateString("en-GB"),
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="products-${Date.now()}.csv"`,
      },
    });
  }

  return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
}

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminProductForm } from "@/components/admin/AdminProductForm";

export const metadata = { title: "Add Product – Admin | AK Store" };

export default function NewProductPage() {
  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1.5 text-sm text-charcoal/60 hover:text-charcoal transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Products
        </Link>
      </div>
      <h1 className="text-2xl font-serif font-bold text-charcoal mb-8">
        Add New Product
      </h1>
      <AdminProductForm />
    </div>
  );
}

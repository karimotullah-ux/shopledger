"use client";

import { useActionState, useRef, useState } from "react";
import {
  FormNotice,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
} from "@/components/auth/auth-shell";
import { productUnits } from "@/lib/products";
import type { ProductFormState } from "@/lib/products/validation";

const initialState: ProductFormState = {};

type ProductAction = (
  state: ProductFormState,
  formData: FormData,
) => Promise<ProductFormState>;

/**
 * Compress a chosen photo in the browser before upload: max
 * 1000px, WebP. Keeps uploads small on weak networks. Falls back
 * to the original file if anything goes wrong.
 */
async function compressImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 400 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob) return file;
    return new File([blob], "product.webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

export function ProductForm({
  action,
  submitLabel,
  pendingLabel,
  defaults,
  currentImageUrl,
}: {
  action: ProductAction;
  submitLabel: string;
  pendingLabel: string;
  defaults?: {
    name: string;
    description: string;
    price: string;
    unit: string;
  };
  currentImageUrl?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleImageChange() {
    const input = fileRef.current;
    const file = input?.files?.[0];
    if (!input || !file) return;
    const compressed = await compressImage(file);
    if (compressed !== file) {
      const transfer = new DataTransfer();
      transfer.items.add(compressed);
      input.files = transfer.files;
    }
    setPreview(URL.createObjectURL(compressed));
  }

  const shownImage = preview ?? currentImageUrl ?? null;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="image" className={labelClassName}>
          Product photo{" "}
          <span className="normal-case tracking-normal">(optional)</span>
        </label>
        {shownImage ? (
          // Local preview or signed URL from private storage.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shownImage}
            alt=""
            className="mt-2 aspect-square w-full rounded-2xl border border-[#e2d5bd] object-cover"
          />
        ) : null}
        <input
          ref={fileRef}
          id="image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          className="mt-2 min-h-[3.35rem] w-full rounded-2xl border border-dashed border-[#cbb98f] bg-[#fffaf0] px-4 py-3 text-base text-[#33283a] outline-none transition file:mr-3 file:rounded-full file:border-0 file:bg-[#5a3a6e] file:px-4 file:py-2 file:text-sm file:font-bold file:text-white focus:border-[#5a3a6e] focus:ring-4 focus:ring-[#e8dcc3]"
        />
        <p className="mt-2 text-sm leading-6 text-[#7a6b80]">
          We shrink the photo before uploading, so it stays light on your
          network.
        </p>
      </div>
      <div>
        <label htmlFor="name" className={labelClassName}>
          Product name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={120}
          defaultValue={state.name ?? defaults?.name}
          placeholder="e.g. Golden Penny Rice 50kg"
          className={inputClassName}
        />
      </div>
      <div>
        <label htmlFor="description" className={labelClassName}>
          Short description{" "}
          <span className="normal-case tracking-normal">(optional)</span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={2}
          maxLength={280}
          defaultValue={state.description ?? defaults?.description}
          placeholder="e.g. Long grain, sold by the bag or measured"
          className={inputClassName}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="price" className={labelClassName}>
            Selling price (₦)
          </label>
          <input
            id="price"
            name="price"
            type="text"
            inputMode="decimal"
            required
            defaultValue={state.price ?? defaults?.price}
            placeholder="e.g. 1500"
            className={inputClassName}
          />
        </div>
        <div>
          <label htmlFor="unit" className={labelClassName}>
            Sold by
          </label>
          <select
            id="unit"
            name="unit"
            required
            defaultValue={state.unit ?? defaults?.unit ?? "piece"}
            className={inputClassName}
          >
            {productUnits.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button type="submit" disabled={pending} className={primaryButtonClassName}>
        {pending ? (
          pendingLabel
        ) : (
          <>
            {submitLabel} <span aria-hidden="true">→</span>
          </>
        )}
      </button>
    </form>
  );
}

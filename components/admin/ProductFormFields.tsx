"use client";

import { useEffect, type ChangeEvent } from "react";
import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from "react-hook-form";
import { Loader2, Star, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { categories } from "@/validations/productValidation";

export const MAX_IMAGES = 4;

export type ProductFormFieldsProps = {
  register: UseFormRegister<any>;
  errors: FieldErrors<any>;
  setValue: UseFormSetValue<any>;
  watch: UseFormWatch<any>;
  imageUrls: string[];
  onFilesSelected: (files: File[]) => void;
  onUpload: () => void;
  onRemoveImage: (url: string) => void;
  onSetFirstImage?: (url: string) => void;
  uploading: boolean;
  hasSelectedFiles: boolean;
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-red-500">{message}</p>;
}

export function ProductFormFields({
  register,
  errors,
  setValue,
  watch,
  imageUrls,
  onFilesSelected,
  onUpload,
  onRemoveImage,
  onSetFirstImage,
  uploading,
  hasSelectedFiles,
}: ProductFormFieldsProps) {
  const rawCategory = watch("category");
  const categoryValue = (categories as readonly string[]).includes(rawCategory)
    ? rawCategory
    : categories[0];

  useEffect(() => {
    if (!rawCategory || !(categories as readonly string[]).includes(rawCategory)) {
      setValue("category", categories[0], { shouldValidate: true });
    }
  }, [rawCategory, setValue]);
  const slotsLeft = MAX_IMAGES - imageUrls.length;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files ? Array.from(e.target.files).slice(0, Math.max(slotsLeft, 0)) : [];
    onFilesSelected(selected);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Product Name (English)</Label>
          <Input id="name" placeholder="e.g. Ayurvedic Weight Gainer" {...register("name")} />
          <FieldError message={errors.name?.message as string} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="nameHi" className="text-emerald-800 font-semibold">Product Name (Hindi / हिंदी)</Label>
          <Input id="nameHi" placeholder="उदा. आयुर्वेदिक वेट गेनर" {...register("nameHi")} />
          <FieldError message={errors.nameHi?.message as string} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Product Title (English)</Label>
          <Input id="title" placeholder="Short marketing title" {...register("title")} />
          <FieldError message={errors.title?.message as string} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="titleHi" className="text-emerald-800 font-semibold">Product Title (Hindi / हिंदी)</Label>
          <Input id="titleHi" placeholder="उदा. शक्ति और ऊर्जा के लिए" {...register("titleHi")} />
          <FieldError message={errors.titleHi?.message as string} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="price">Price (₹)</Label>
          <Input
            id="price"
            type="number"
            step="0.01"
            placeholder="e.g. 599"
            {...register("price", { valueAsNumber: true })}
          />
          <FieldError message={errors.price?.message as string} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="discountPrice">Discount Price (₹) — optional</Label>
          <Input
            id="discountPrice"
            type="number"
            step="0.01"
            placeholder="e.g. 499"
            {...register("discountPrice", { valueAsNumber: true })}
          />
          <FieldError message={errors.discountPrice?.message as string} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="description">Description (English)</Label>
          <Textarea
            id="description"
            className="h-[140px]"
            placeholder="What is this product, and why should someone buy it?"
            {...register("description")}
          />
          <FieldError message={errors.description?.message as string} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="descriptionHi" className="text-emerald-800 font-semibold">Description (Hindi / हिंदी)</Label>
          <Textarea
            id="descriptionHi"
            className="h-[140px]"
            placeholder="उत्पाद का विवरण हिंदी में दर्ज करें..."
            {...register("descriptionHi")}
          />
          <FieldError message={errors.descriptionHi?.message as string} />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Category</Label>
          <Select
            value={categoryValue ?? undefined}
            onValueChange={(value) => setValue("category", value, { shouldValidate: true })}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldError message={errors.category?.message as string} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="inStock">Stock Quantity</Label>
          <Input
            id="inStock"
            type="number"
            placeholder="e.g. 25 (0 for Out of Stock)"
            {...register("inStock", { valueAsNumber: true })}
          />
          <FieldError message={errors.inStock?.message as string} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="galleryImage">
          Product Images ({imageUrls.length}/{MAX_IMAGES}) — at least 1 required
        </Label>
        <Input
          id="galleryImage"
          multiple
          type="file"
          accept="image/*"
          disabled={slotsLeft <= 0}
          onChange={handleFileChange}
        />

        <Button type="button" variant="outline" disabled={!hasSelectedFiles || uploading || slotsLeft <= 0} onClick={onUpload}>
          {uploading && <Loader2 className="size-4 animate-spin" />}
          {uploading ? "Uploading..." : "Upload Selected Images"}
        </Button>

        {imageUrls.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-2">
            {imageUrls.map((image, index) => (
              <div
                key={image}
                className={`relative inline-block rounded border overflow-hidden ${
                  index === 0 ? "ring-2 ring-emerald-600 border-emerald-600" : ""
                }`}
              >
                <img src={image} alt="" className="h-[110px] w-[110px] object-cover" />
                {index === 0 ? (
                  <span className="absolute top-1 left-1 inline-flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                    <Star className="size-2.5 fill-current" />
                    First
                  </span>
                ) : (
                  onSetFirstImage && (
                    <button
                      type="button"
                      onClick={() => onSetFirstImage(image)}
                      className="absolute inset-x-1 bottom-1 inline-flex items-center justify-center gap-1 rounded bg-black/70 hover:bg-emerald-700 px-1.5 py-1 text-[10px] font-medium text-white transition-colors cursor-pointer"
                    >
                      <Star className="size-2.5" />
                      Set as First
                    </button>
                  )
                )}
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-sm"
                  className="absolute top-1 right-1"
                  onClick={() => onRemoveImage(image)}
                >
                  <X className="size-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

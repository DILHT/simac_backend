import type { IProductImage } from "@/types/store.types";

export function normalizeProductImages(images?: string[] | IProductImage[]) {
  return (images ?? []).map((image, index) => {
    if (typeof image === "string") {
      return {
        url: image,
        isPrimary: index === 0,
        alt: null,
      };
    }

    return {
      url: image.url,
      isPrimary: image.isPrimary ?? index === 0,
      alt: image.alt ?? null,
    };
  });
}

export function toImageObjects(images?: string[]) {
  return (images ?? []).map((url, index) => ({
    url,
    isPrimary: index === 0,
    alt: null,
  }));
}

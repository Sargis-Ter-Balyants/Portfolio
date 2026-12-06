import Image from "next/image";
import { mediaWidths } from "@/lib/media-sizes";

export function ManagedImage({
  id,
  alt,
  width,
  height,
  sizes,
  className,
  priority = false,
}: {
  id: string;
  alt: string;
  width?: number;
  height?: number;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  const path = `/api/media/${id}`;
  const variants = width
    ? [
        ...mediaWidths
          .filter((size) => size < width)
          .map((size) => `${path}?w=${size} ${size}w`),
        `${path} ${width}w`,
      ]
    : [];
  return (
    <picture>
      {variants.length > 1 && (
        <source type="image/webp" srcSet={variants.join(", ")} sizes={sizes} />
      )}
      <Image
        src={path}
        alt={alt}
        width={width ?? 960}
        height={height ?? 560}
        unoptimized
        className={className}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
      />
    </picture>
  );
}

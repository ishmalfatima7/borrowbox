import Image from "next/image";

export function Avatar({ name, image, size = 32 }: { name: string; image?: string | null; size?: number }) {
  const words = name.trim().split(/\s+/);
  const initials = (words[0][0] || "") + (words.length > 1 ? words[words.length - 1][0] : "");
  return (
    <span aria-hidden="true" className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-100 font-bold uppercase text-emerald-900 ring-1 ring-emerald-900/10"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.37) }}>
      {image?.startsWith("data:image/webp;base64,")
        ? <Image unoptimized src={image} alt="" width={size} height={size} className="h-full w-full object-cover" />
        : initials || "U"}
    </span>
  );
}

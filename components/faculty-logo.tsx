import Image from "next/image";
import { cn } from "@/lib/utils";

export function FacultyLogo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-xs ring-1 ring-black/5",
        className,
      )}
    >
      <Image
        src="/LogoMed2.png"
        alt="คณะแพทยศาสตร์ มหาวิทยาลัยพะเยา"
        width={64}
        height={64}
        sizes="64px"
        loading="eager"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

import { ShieldCheck } from "lucide-react";

interface VerifiedBadgeProps {
  department: string;
  compact?: boolean;
}

export function VerifiedBadge({ department, compact = false }: VerifiedBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-800 ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
      title={department ? `Verified UVAS Student • ${department}` : "Verified UVAS Student"}
    >
      <ShieldCheck className={compact ? "h-3 w-3 shrink-0 text-emerald-600" : "h-3.5 w-3.5 shrink-0 text-emerald-600"} />
      <span>
        Verified UVAS Student{department && " • " + department}
      </span>
    </span>
  );
}

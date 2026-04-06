import React from "react";
import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface VerifiedBadgeProps {
  className?: string;
}

const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({ className }) => {
  return (
    <BadgeCheck
      className={cn("inline-block h-4 w-4 fill-sky-500 text-white", className)}
      aria-label="Verified"
    />
  );
};

export default VerifiedBadge;

import { Ellipsis, Flag, Ban } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function MemberActionsMenu({
  label,
  onReport,
  onBlock,
}: {
  label: string;
  onReport: () => void;
  onBlock: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className="grid size-11 shrink-0 place-items-center rounded-full text-white/60 hover:bg-white/8 hover:text-white"
        >
          <Ellipsis className="size-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="min-h-11 gap-2" onSelect={onReport}>
          <Flag /> Report
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2" onSelect={onBlock}>
          <Ban /> Block
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

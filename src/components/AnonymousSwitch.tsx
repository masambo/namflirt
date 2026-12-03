import { useId } from "react";
import { Switch } from "@/components/ui/switch";

export function AnonymousSwitch({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-white/20 bg-white/5 px-3 text-sm font-semibold has-[[data-state=checked]]:border-primary/60"
    >
      Anonymous
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        className="data-[state=unchecked]:bg-white/25 [&>span]:bg-white"
      />
    </label>
  );
}

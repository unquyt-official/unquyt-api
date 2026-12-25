import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

/** A styled native <select>: accessible and great on phones. */
export function NativeSelect({
  options,
  placeholder,
  className,
  ...props
}: React.ComponentProps<"select"> & {
  options: Option[];
  placeholder?: string;
}) {
  return (
    <select
      className={cn(
        "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30 h-10 w-full min-w-0 rounded-lg border bg-transparent px-2.5 text-base outline-none focus-visible:ring-3 disabled:opacity-50 md:text-sm",
        className,
      )}
      {...props}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

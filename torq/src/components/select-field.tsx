import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";

type Props = React.ComponentProps<typeof NativeSelect> & {
  label: string;
  name: string;
  errors?: string[];
};

export function SelectField({ label, name, errors, ...props }: Props) {
  const hasError = Boolean(errors?.length);
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <NativeSelect
        id={name}
        name={name}
        aria-invalid={hasError || undefined}
        aria-describedby={hasError ? `${name}-error` : undefined}
        {...props}
      />
      {hasError && (
        <p id={`${name}-error`} className="text-destructive text-sm">
          {errors![0]}
        </p>
      )}
    </div>
  );
}

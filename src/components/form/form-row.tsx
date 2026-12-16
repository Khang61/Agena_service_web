import { cn } from "@/lib/utils";

/** Dòng form kiểu "nhãn bên trái – ô nhập bên phải" (xếp dọc trên điện thoại). */
export function FormRow({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-1.5 sm:grid-cols-[9.5rem_1fr] sm:items-start sm:gap-4", className)}>
      <label htmlFor={htmlFor} className="text-base text-foreground sm:pt-1.5">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      <div className="min-w-0">
        {children}
        {hint && !error && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        {error && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

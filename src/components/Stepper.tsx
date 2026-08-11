type Props = {
  steps: string[];
  current: number;
  accent?: "red" | "green";
};

export default function Stepper({ steps, current, accent = "red" }: Props) {
  const activeBg = accent === "red" ? "bg-brand-red" : "bg-brand-green";

  return (
    <ol className="flex flex-wrap items-center gap-x-3 gap-y-2" aria-label="Pasos">
      {steps.map((step, index) => {
        const state = index < current ? "done" : index === current ? "active" : "todo";
        return (
          <li key={step} className="flex items-center gap-2">
            <span
              aria-hidden
              className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold text-white ${
                state === "todo" ? "bg-line text-muted" : state === "done" ? "bg-brand-green" : activeBg
              }`}
            >
              {state === "done" ? "✓" : index + 1}
            </span>
            <span
              className={`text-sm ${
                state === "active" ? "font-bold text-brand-dark" : "text-muted"
              }`}
            >
              {step}
            </span>
            {index < steps.length - 1 && (
              <span aria-hidden className="hidden h-px w-6 bg-line sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

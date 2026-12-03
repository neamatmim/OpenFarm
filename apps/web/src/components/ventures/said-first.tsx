/** One figure the Owner is shown before an act nothing undoes. */
export interface SaidFirst {
  key: string;
  label: string;
  value: string;
  /** Whether it is something to stop at. */
  warns?: boolean;
}

/** The figures a Venture's act is asked about with, a line each. */
export const SaidFirstList = ({ said }: { said: SaidFirst[] }) => (
  <dl className="divide-border flex flex-col divide-y text-sm">
    {said.map((one) => (
      <div className="flex justify-between gap-3 py-2" key={one.key}>
        <dt>{one.label}</dt>
        <dd
          className={one.warns ? "text-warning tabular-nums" : "tabular-nums"}
        >
          {one.value}
        </dd>
      </div>
    ))}
  </dl>
);

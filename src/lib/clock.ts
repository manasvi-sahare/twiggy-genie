export type Clock = () => Date;

/** FIXED_CLOCK (ISO timestamp) pins time for evaluation runs. Leave unset otherwise. */
export const clock: Clock = () => {
  const fixed = process.env.FIXED_CLOCK;
  if (!fixed) return new Date();
  const date = new Date(fixed);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid FIXED_CLOCK");
  return date;
};

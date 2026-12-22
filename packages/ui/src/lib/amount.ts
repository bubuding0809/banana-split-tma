/**
 * Cleans what a user typed into a decimal amount. Returns `null` when the text
 * cannot become a valid amount, so the caller keeps the previous value.
 */
export const parseAmountInput = (
  raw: string,
  { maxIntegerDigits = 10, decimals = 2 } = {}
): string | null => {
  let text = raw.trim();
  // A lone comma is a decimal separator on many iOS keyboards. With a dot
  // present, commas are thousands separators.
  text = text.includes(".") ? text.replaceAll(",", "") : text.replace(",", ".");
  if (text === "") return "";
  if (decimals === 0) text = text.replace(/\.$/, "");
  if (!/^\d*(\.\d*)?$/.test(text)) return null;

  const [integer = "", fraction] = text.split(".");
  if (integer.replace(/^0+/, "").length > maxIntegerDigits) return null;
  if (fraction !== undefined && fraction.length > decimals) return null;

  const normalized = integer.replace(/^0+(?=\d)/, "") || "0";
  return fraction === undefined ? normalized : `${normalized}.${fraction}`;
};

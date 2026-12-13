// Keep JSON values intact while preventing HTML from ending the script element.
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

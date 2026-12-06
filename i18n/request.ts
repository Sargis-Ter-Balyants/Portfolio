import { getRequestConfig } from "next-intl/server";
export default getRequestConfig(async ({ requestLocale }) => {
  const locale = (await requestLocale) === "am" ? "am" : "en";
  return {
    locale,
    messages:
      locale === "am"
        ? (await import("../messages/am.json")).default
        : (await import("../messages/en.json")).default,
  };
});

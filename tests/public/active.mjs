import { Browser } from "@bowl/sdk";
const browser = await Browser.current();
try {
  const page = browser.authorizedTab();
  const host = new URL(await page.origin()).hostname;
  if (!["www.python.org", "playwright.dev"].includes(host) || !(await page.title()).trim())
    throw Error("Unexpected page");
  const marks = [75, 85, 80];
  console.log(host, marks.reduce((a,b) => a+b, 0) / marks.length);
} finally {
  await browser.disconnect();
}

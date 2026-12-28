// Run with bowl -a -s automation.js from a project containing @bowl/sdk.
async function main() {
  const { Browser } = await import("@bowl/sdk");
  const browser = await Browser.current();
  try {
    console.log(await browser.authorizedTab().title());
  } finally {
    await browser.disconnect();
  }
}

main().catch((error) => {
  console.error(error.code || "Cannot read the active page");
  process.exitCode = 1;
});

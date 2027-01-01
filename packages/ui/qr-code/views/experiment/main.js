import { translator } from "@papit/translator";
import "@papit/codeblock";
import "@splasher/qr-code";

translator.add({ id: "en", meta: { language: "en", region: "GB" }, url: "/translations/en.json" });
await translator.change("en");

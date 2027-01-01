// npm run site [-- --base=/<repo>/]: builds everything GitHub Pages gets, in packages/app/dist
//   /           the game
//   /showcase   every package of the project
import fs from "node:fs";
import { spawnSync } from "node:child_process";

const APP = "packages/app";
const OUTPUT = `${APP}/dist`;

const base = process.argv.find(arg => arg.startsWith("--base="))?.slice("--base=".length) || "/";

function run(command, cwd) {
    const result = spawnSync(command, { stdio: "inherit", shell: true, cwd });
    if (result.status !== 0) process.exit(result.status ?? 1);
}

/** Every file below, with / between. */
function files(folder) {
    return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(`${folder}/${entry.name}`) : [`${folder}/${entry.name}`]);
}

fs.rmSync(OUTPUT, { recursive: true, force: true });

// first, so it can't pick up files from the game's output
run(`node bin/showcase.mjs --base=${base}showcase/`);
run(`npx @papit/static --target=app --output=dist --base=${base} --info`, APP);

fs.renameSync("showcase", `${OUTPUT}/showcase`);

// @papit/static only takes the assets of packages. The root ones go along here, into the map each page already has
// from "/audio/x.mp3" to where it is under the base
fs.cpSync("asset", `${OUTPUT}/asset`, { recursive: true });
const MAP = "const m={";
const urls = files("asset").map(file => `${JSON.stringify(file.slice("asset".length))}:${JSON.stringify(base + file)},`).join("");
for (const page of files(OUTPUT).filter(file => file.endsWith(".html")))
{
    const html = fs.readFileSync(page, "utf8");
    if (html.includes(MAP)) fs.writeFileSync(page, html.replace(MAP, () => MAP + urls));
    else if (page === `${OUTPUT}/index.html`) throw new Error("the game's page has no asset map, it would be silent");
}

// the version on the front page is the one in packages/app/package.json
const { version } = JSON.parse(fs.readFileSync(`${APP}/package.json`, "utf8")), page = `${OUTPUT}/index.html`;
const html = fs.readFileSync(page, "utf8"), stamped = html.replace('name="version" content="dev"', `name="version" content="${version}"`);
if (stamped === html) throw new Error(`no version in ${page}`);
fs.writeFileSync(page, stamped);

console.log(`\nsite ready: cd ${OUTPUT} && python3 -m http.server 8000`);

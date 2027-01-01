import "@papit/button";
import { explain, Session } from "@splasher/session";

const button = document.querySelector("pap-button"), log = document.querySelector("pre");
const say = text => { log.textContent += `${text}\n`; };

const host = new Session("Host", say), guest = new Session("Guest");
for (const [name, session] of Object.entries({ host, guest }))
{
    session.on("members", members => say(`${name} sees ${members.map(member => member.name).join(" and ")}`));
    session.on("note", ({ data }) => say(`${name} hears: ${data.text}`));
}

const hello = () => {
    host.send("chat", { text: "hello from the host" });
    guest.send("chat", { text: "hello from the guest" });
};

button.addEventListener("click", async () => {
    button.disabled = true;
    try
    {
        await host.create();
        say(`the code is ${host.code}`);
        await guest.join(host.code);
        button.textContent = "Say hello";
        button.disabled = false;
        button.addEventListener("click", hello);
    }
    catch (error) { say(explain(error)); }
}, { once: true });

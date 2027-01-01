import { archive } from "./zip.js";
import { plan, samples, inspect } from "./plan.js";

const byId = id => document.getElementById(id);
const status = byId("status");
const save = byId("save");
const download = byId("download");
const settings = byId("settings");
let selection = samples;
let entries = [];

function resetDownload() {
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute("href");
  download.hidden = true;
  save.hidden = false;
  save.disabled = true;
}

function preview() {
  resetDownload();
  const rows = byId("rows");
  rows.replaceChildren();
  entries = [];
  try {
    entries = plan(selection, Object.fromEntries(new FormData(settings)));
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  for (const entry of entries) {
    const row = rows.insertRow();
    row.insertCell().textContent = entry.file?.webkitRelativePath || entry.name || entry.file.name;
    row.insertCell().textContent = entry.path;
    row.insertCell().textContent = entry.detail;
  }
  const demo = selection === samples;
  const total = entries.length;
  status.textContent = demo ? "Sample preview. Choose your own files to make a ZIP." :
    total + " of " + selection.length + " selected files included." + (total ? " " + entries.filter(entry => entry.detail.startsWith("EXIF")).length + " with EXIF dates." : " Choose JPEG photos.");
  save.disabled = demo || !total;
}

function busy(active) {
  for (const element of document.querySelectorAll("button, input, select")) element.disabled = active;
  byId("drop").setAttribute("aria-busy", String(active));
}

async function select(files) {
  if (!files.length || byId("choose").disabled) return;
  busy(true);
  resetDownload();
  byId("rows").replaceChildren();
  selection = [];
  try {
    if (files.length > 500 || files.reduce((sum, file) => sum + file.size, 0) > 200 * 1024 * 1024) {
      throw Error("Select up to 500 files totaling at most 200 MiB. Try a smaller batch.");
    }
    for (const file of files) {
      status.textContent = "Reading photo dates: " + (selection.length + 1) + " of " + files.length;
      selection.push(await inspect(file));
    }
    busy(false);
    preview();
  } catch (error) {
    busy(false);
    status.textContent = error.message;
    save.disabled = true;
  }
}

for (const [id, button] of [["files", "choose"], ["folder", "directory"]]) {
  const input = byId(id);
  byId(button).onclick = () => input.click();
  input.onchange = () => {
    select(Array.from(input.files));
    input.value = "";
  };
}
const drop = byId("drop");
drop.ondragover = event => {
  event.preventDefault();
  drop.classList.add("active");
};
drop.ondragleave = () => drop.classList.remove("active");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("active");
  if (byId("choose").disabled) return;
  if (Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
    status.textContent = "Use Choose folder to include its contents. The previous preview is still shown.";
    return;
  }
  select(Array.from(event.dataTransfer.files));
};
byId("sample").onclick = () => {
  selection = samples;
  preview();
};
settings.oninput = preview;
settings.onsubmit = event => event.preventDefault();
save.onclick = async () => {
  busy(true);
  let count = 0;
  status.textContent = "Preparing ZIP...";
  try {
    const blob = await archive(entries, () => {
      status.textContent = "Copied " + ++count + " of " + entries.length;
    });
    download.href = URL.createObjectURL(blob);
    save.hidden = true;
    download.hidden = false;
    download.focus();
    status.textContent = "Your ZIP is ready. The original files are unchanged.";
  } catch {
    status.textContent = "Could not read a file. Select the files again or try a smaller batch.";
  } finally {
    busy(false);
  }
};
preview();

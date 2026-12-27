const byId = id => document.getElementById(id);
const sample = [
  "Camera/IMG_1820.jpg", "Phone/Screenshot_042.png", "Camera/IMG_1821.heic",
  "Trip/Beach.webp", "Desktop/Screen Shot 2024-05-12.png", "Phone/IMG_1820.jpg"
].map((path, index) => ({ path, modified: new Date(2025, index, 12) }));

const formats = new Set("jpg jpeg jpe png webp gif heic heif avif bmp tif tiff raw dng arw cr2 cr3 nef raf orf rw2 srw jxl".split(" "));

function isPhoto({ path }) {
  const name = path.split("/").pop();
  return name.lastIndexOf(".") > 0 && formats.has(name.split(".").pop().toLowerCase());
}

function metadata(file, path = file.webkitRelativePath || file.name) {
  return { path, modified: new Date(file.lastModified) };
}

// Directory readers can return multiple batches even for a single folder.
async function collect(entry, prefix, result) {
  if (entry.isFile) {
    const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
    result.push(metadata(file, prefix + file.name));
    return;
  }
  const reader = entry.createReader();
  while (true) {
    const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) return;
    for (const child of batch) await collect(child, prefix + entry.name + "/", result);
  }
}

function groupName(rule, extension, modified, name) {
  if (rule === "initial") return /^[a-z0-9]/i.test(name) ? name[0].toUpperCase() : "Other";
  if (rule === "extension") return /^[a-z0-9_-]{1,24}$/.test(extension) ? extension.toUpperCase() : "Other";
  if (!Number.isFinite(modified.getTime())) return "Unknown date";
  const year = String(modified.getFullYear());
  return rule === "year" ? year : year + "/" + String(modified.getMonth() + 1).padStart(2, "0");
}

let selection = sample;
let plan = [];
let revision = 0;
const group = byId("group");
const sub = byId("sub");
const screenshots = byId("screenshots");
const target = byId("target");
const feedback = byId("status");

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function render() {
  for (const option of sub.options) option.disabled = option.value === group.value;
  if (group.value === sub.value) sub.value = "none";
  const match = screenshots.value === "separate";
  const folder = target.value.trim();
  const invalid = Boolean(match) && (!folder || /\.$|[<>:"/\\|?*\x00-\x1f]/.test(folder)
    || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(folder));
  target.setAttribute("aria-invalid", String(Boolean(invalid)));
  feedback.textContent = invalid ? "Enter a valid single folder name for the screenshot rule." : "";
  byId("source").textContent = selection === sample ? "Sample files" : "Your selection";
  byId("export").disabled = !selection.length || Boolean(invalid);
  byId("clear").disabled = !selection.length;
  const folders = new Map();
  const counts = new Map();
  const before = document.createDocumentFragment();
  plan = [];
  let likely = 0;
  for (const { path, modified } of selection) {
    const name = path.split("/").pop();
    const dot = name.lastIndexOf(".");
    const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
    let destination = groupName(group.value, extension, modified, name);
    const screenshot = /(?:^|[^a-z])(?:screen[ _-]?(?:shot|capture)|screengrab|snip(?:ping tool)?|capture d[’']écran|captura de pantalla)(?![a-z])/i.test(name);
    if (screenshot) likely++;
    if (match && !invalid && screenshot) destination = folder;
    if (sub.value !== "none") destination += "/" + groupName(sub.value, extension, modified, name);
    const proposed = destination + "/" + name;
    const key = proposed.normalize().toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
    const row = { original: path, proposed, likelyScreenshot: screenshot, duplicate: false };
    plan.push(row);
    if (!folders.has(destination)) folders.set(destination, []);
    folders.get(destination).push({ name, row, key });
    before.append(element("li", screenshot ? path + " · Likely screenshot" : path));
  }

  const after = document.createDocumentFragment();
  let duplicates = 0;
  for (const [path, entries] of [...folders].sort(([a], [b]) => a.localeCompare(b))) {
    const tree = document.createElement("details");
    tree.open = folders.size <= 8;
    tree.append(element("summary", path + "/  ·  " + entries.length));
    const list = document.createElement("ul");
    for (const { name, row, key } of entries) {
      row.duplicate = counts.get(key) > 1;
      if (row.duplicate) duplicates++;
      list.append(element("li", row.duplicate ? name + " — duplicate path" : name));
    }
    tree.append(list);
    after.append(tree);
  }
  byId("before").replaceChildren(before);
  byId("after").replaceChildren(after);
  const summary = plan.length + (plan.length === 1 ? " file" : " files")
    + " \u00b7 " + folders.size + (folders.size === 1 ? " destination folder" : " destination folders");
  byId("summary").textContent = plan.length
    ? summary + " · " + likely + " likely screenshot(s)" + (duplicates ? " · " + duplicates + " files share destinations" : "")
    : "Choose images or try the sample to see a preview.";
}

function replaceSelection(files) {
  revision++;
  selection = files === sample ? sample : files.filter(isPhoto);
  render();
  const skipped = files.length - selection.length;
  if (skipped) feedback.textContent += " Skipped " + skipped + " unsupported files.";
}

for (const control of [group, sub, screenshots, target]) control.oninput = render;
byId("clear").onclick = () => replaceSelection([]);
byId("sample").onclick = () => replaceSelection(sample);
byId("choose").onclick = () => byId("files").click();
byId("directory").onclick = () => byId("folder").click();
byId("directory").hidden = !("webkitdirectory" in byId("folder"));
for (const input of [byId("files"), byId("folder")]) {
  input.onchange = () => {
    if (input.files.length) replaceSelection(Array.from(input.files, file => metadata(file)));
    input.value = "";
  };
}

const drop = byId("drop");
window.addEventListener("dragover", event => event.preventDefault());
window.addEventListener("drop", event => event.preventDefault());
drop.ondragover = event => {
  event.preventDefault();
  drop.classList.add("active");
};
drop.ondragleave = () => drop.classList.remove("active");
drop.ondrop = async event => {
  event.preventDefault();
  drop.classList.remove("active");
  const request = ++revision;
  feedback.textContent = "Gathering file names…";
  try {
    const result = [];
    const items = [...event.dataTransfer.items].filter(item => item.kind === "file");
    // Capture all entries while the drag data store is still accessible.
    if (items.length && items[0].webkitGetAsEntry) {
      const entries = items.map(item => item.webkitGetAsEntry());
      for (const entry of entries) await collect(entry, "", result);
    } else {
      for (const file of event.dataTransfer.files) result.push(metadata(file));
    }
    if (request !== revision) return;
    if (result.length) replaceSelection(result);
    else feedback.textContent = "No files found. Choose files or a folder above.";
  } catch {
    if (request === revision) feedback.textContent = "Couldn’t list the entire selection. Try the file or folder picker.";
  }
};

byId("export").onclick = () => {
  const link = document.createElement("a");
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
  link.href = URL.createObjectURL(blob);
  link.download = "galoria-plan.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
render();

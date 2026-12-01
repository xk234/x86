import { OPFSDisk } from "./opfs-disk.js";
const $ = (id) => document.getElementById(id);
const log = (message) => { $("log").textContent += message + "\n"; };
let disk = null;
function status(message, good = false) { $("status").textContent = message; $("status-dot").style.background = good ? "#72e0a2" : "#d2a85f"; }
function updateDisk() {
  const size = disk?.size || 0;
  $("disk-size").textContent = size ? (size / 1048576).toFixed(1) + " MiB" : "Empty";
  $("disk-state").textContent = size ? "Stored in this origin OPFS" : "No virtual disk installed";
  $("storage-state").textContent = disk ? "OPFS ready" : "Unavailable";
  $("disk-meter").style.width = size ? "100%" : "0%";
  $("install").disabled = !disk;
}
async function initialize() {
  try {
    disk = await OPFSDisk.open(); status("OPFS ready", true);
    $("welcome").textContent = "Persistent disk storage is ready.";
    log("✓ Origin Private File System available");
    log("✓ Disk handle opened without loading its contents into memory");
    log("Disk size: " + disk.size.toLocaleString() + " bytes"); updateDisk();
    const estimate = await navigator.storage.estimate?.();
    if (estimate?.quota) log("Storage quota estimate: " + (estimate.quota / 1048576).toFixed(0) + " MiB");
    $("asset-warning").textContent = "Boot assets are not installed yet. OPFS is ready, but Linux cannot boot until the matching v86 runtime, BIOS, kernel, initramfs, and rootfs files are added. See docs/BOOT-ASSETS.md.";
    $("asset-warning").classList.remove("hidden");
  } catch (error) {
    status("Storage unavailable"); $("storage-state").textContent = "Unavailable";
    $("welcome").textContent = "Could not initialize persistent storage."; log("ERROR: " + error.message);
    $("asset-warning").textContent = "OPFS is required. This build does not silently fall back to IndexedDB or RAM. Open over HTTPS in a supported browser.";
    $("asset-warning").classList.remove("hidden");
  }
}
$("install").addEventListener("click", () => {
  const picker = document.createElement("input"); picker.type = "file"; picker.accept = ".img,.raw,.bin";
  picker.onchange = async () => {
    const file = picker.files?.[0]; if (!file) return;
    try {
      status("Importing disk image…");
      await disk.loadFile(file, (done, total) => { $("disk-state").textContent = "Importing " + (done / total * 100).toFixed(0) + "%"; });
      log("✓ Imported " + file.name); updateDisk(); status("Disk imported", true);
    } catch (error) { status("Import failed"); log("ERROR: " + error.message); }
  }; picker.click();
});
$("reset").addEventListener("click", async () => {
  if (!disk || !confirm("Permanently delete this origin's x86 virtual disk?")) return;
  try { await disk.delete(); disk = await OPFSDisk.open(); updateDisk(); log("Virtual disk deleted."); status("Disk reset", true); }
  catch (error) { log("Reset failed: " + error.message); }
});
$("save").addEventListener("click", () => log("Emulator is not connected yet."));
$("command").addEventListener("keydown", (event) => { if (event.key === "Enter") event.preventDefault(); });
initialize();

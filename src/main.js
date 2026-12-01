import { OPFSDisk } from "./opfs-disk.js";

const $ = (id) => document.getElementById(id);
const ALPINE_MANIFEST = "https://github.com/xk234/x86/releases/download/alpine/alpine-manifest.json";
const log = (message) => { $("log").textContent += message + "\n"; };
let disk = null;

function status(message, good = false) {
  $("status").textContent = message;
  $("status-dot").style.background = good ? "#72e0a2" : "#d2a85f";
}

function updateDisk() {
  const size = disk?.size || 0;
  $("disk-size").textContent = size ? (size / 1048576).toFixed(1) + " MiB" : "Empty";
  $("disk-state").textContent = size ? "Stored in this origin OPFS" : "No Alpine disk installed";
  $("storage-state").textContent = disk ? "OPFS ready" : "Unavailable";
  $("disk-meter").style.width = size ? "100%" : "0%";
  $("install").disabled = !disk;
}

async function installAlpine() {
  if (!disk) throw new Error("OPFS disk is not initialized.");
  $("install").disabled = true;
  status("Fetching Alpine manifest…");
  $("welcome").textContent = "Downloading the Anura-compatible Alpine image into OPFS…";
  try {
    const response = await fetch(ALPINE_MANIFEST, { cache: "no-store" });
    if (!response.ok) throw new Error("Alpine image release is not published yet (HTTP " + response.status + "). Run the Build Anura Alpine image workflow in GitHub Actions first.");
    const manifest = await response.json();
    if (!Array.isArray(manifest.rootfs) || !manifest.rootfs.length) throw new Error("The Alpine manifest has no rootfs chunks.");

    log("Image profile: " + manifest.profile);
    log("Kernel: " + manifest.kernel);
    log("Initramfs: " + manifest.initrd);
    log("Rootfs chunks: " + manifest.rootfs.length + " (gzip, streamed one at a time)");
    status("Installing Alpine…");

    await disk.loadChunks(manifest.rootfs, (done, total, bytes) => {
      const percent = (done / total * 100).toFixed(0);
      $("disk-state").textContent = "Installing Alpine " + percent + "% · " + (bytes / 1048576).toFixed(1) + " MiB";
      status("Installing Alpine " + percent + "%");
    });

    updateDisk();
    $("disk-state").textContent = "Alpine ext4 rootfs installed in OPFS";
    $("welcome").textContent = "Alpine image installed. The v86 boot runtime and PTY wiring are the next integration step.";
    log("✓ Alpine ext4 root filesystem installed: " + disk.size.toLocaleString() + " bytes");
    status("Alpine installed", true);
  } catch (error) {
    status("Alpine install failed");
    log("ERROR: " + error.message);
    throw error;
  } finally {
    $("install").disabled = false;
  }
}

async function initialize() {
  try {
    disk = await OPFSDisk.open();
    status("OPFS ready", true);
    $("welcome").textContent = "Persistent disk storage is ready.";
    log("✓ Origin Private File System available");
    log("✓ Disk handle opened without loading its contents into memory");
    log("Disk size: " + disk.size.toLocaleString() + " bytes");
    const estimate = await navigator.storage.estimate?.();
    if (estimate?.quota) log("Storage quota estimate: " + (estimate.quota / 1048576).toFixed(0) + " MiB");
    $("asset-warning").textContent = "Install the Anura-compatible Alpine i386 image to create the Linux ext4 disk. v86 boot assets and terminal transport are still being integrated.";
    $("asset-warning").classList.remove("hidden");
    updateDisk();
  } catch (error) {
    status("Storage unavailable");
    $("storage-state").textContent = "Unavailable";
    $("welcome").textContent = "Could not initialize persistent storage.";
    log("ERROR: " + error.message);
    $("asset-warning").textContent = "OPFS is required. This build does not silently fall back to IndexedDB or RAM. Open over HTTPS in a supported browser.";
    $("asset-warning").classList.remove("hidden");
  }
}

$("install").addEventListener("click", async () => {
  try { await installAlpine(); }
  catch (error) { console.error(error); }
});

$("reset").addEventListener("click", async () => {
  if (!disk || !confirm("Permanently delete this origin's x86 virtual disk?")) return;
  try {
    await disk.delete();
    disk = await OPFSDisk.open();
    updateDisk();
    $("welcome").textContent = "Local disk deleted.";
    log("Virtual disk deleted.");
    status("Disk reset", true);
  } catch (error) {
    log("Reset failed: " + error.message);
  }
});

$("save").addEventListener("click", () => log("The emulator is not connected yet."));
$("command").addEventListener("keydown", (event) => {
  if (event.key === "Enter") event.preventDefault();
});

initialize();

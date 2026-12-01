# Boot asset integration

The v86 runtime requires a compatible JavaScript API and WASM binary, SeaBIOS and VGA BIOS, Linux bzImage, initramfs, and ext4 root filesystem image.

Expected project layout (verify actual filenames before enabling boot):

- public/vendor/v86/libv86.js
- public/vendor/v86/v86.wasm
- public/bios/seabios.bin
- public/bios/vgabios.bin
- public/images/alpine/vmlinuz
- public/images/alpine/initramfs
- public/images/alpine/rootfs/aa and subsequent chunks

Do not use floating latest URLs. Pin the v86 commit and boot image version and preserve upstream licenses.

AnuraOS config references /x86images/alpine-boot/vmlinuz-virt, /x86images/alpine-boot/initramfs-virt, and rootfs chunks aa through au. Those files are not present in the checked-in public/x86images directory (only bzResize and resizefs.img are present). Its x86_image_wizard/alpine directory contains image build inputs/scripts. The deployed /fs/boot/bzimage and /fs/boot/initrd.img paths are generated assets, not present in the source config alone.

The OPFS adapter implements size and asynchronous slice(start,end) returning Blob. Its save path flushes v86 block_cache entries, treating keys as 256-byte block offsets as in the Anura integration. Confirm this against the exact v86 build before wiring boot. Test boundary reads/writes, reload persistence, quota errors, interrupted image installation, and concurrent flushes.


## Building and installing the matching Alpine image

Run **Actions → Build Anura Alpine image → Run workflow** in the xk234/x86 repository. The workflow checks out xk234/AnuraOS with its submodules, runs the upstream Alpine image builder (including the Twisp-enabled epoxy PTY service), compresses each rootfs segment independently, and publishes the kernel, initramfs, manifest, and rootfs segments to the `alpine` GitHub Release.

After the release is published, deploy this Vite site and press **Install Alpine**. The browser fetches the release manifest, streams each gzip segment through `DecompressionStream`, and writes the uncompressed ext4 image directly into OPFS. It does not assemble the whole image in RAM.

The release build currently provides the Linux disk and boot images only. It does not yet start v86; the matching v86 runtime/BIOS integration and Twisp/Wisp PTY bridge are still required before a shell can boot.


## Static hosting model (no GitHub Actions)

Cloudflare Pages is the deployment/build platform. GitHub stores the source and static assets only. The frontend fetches `/assets/alpine-manifest.json`; the manifest references same-origin static kernel, initramfs, and compressed rootfs chunk files. Place those files under `public/assets/` before deployment; Vite copies them to `dist/assets/`.

No GitHub Actions workflow is required for Pages builds or runtime. The Alpine image itself must be produced separately and added as static assets. Cloudflare Pages' Vite build only packages and publishes files; it does not run the privileged Docker-based upstream image builder.

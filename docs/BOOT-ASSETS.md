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

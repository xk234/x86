# Anura-compatible boot and PTY integration

This project deliberately tracks the x86 implementation in xk234/AnuraOS rather than inventing a new emulator stack.

Pinned upstream:
- AnuraOS source: https://github.com/xk234/AnuraOS
- v86 submodule: MercuryWorkshop/v86
- v86 submodule commit in AnuraOS: bfbc608abd25591bfc391303463dd6a83b72f109
- Alpine profile: the i386 Alpine image built by x86_image_wizard/alpine/build-alpine-bin.sh

The Anura V86Backend contract uses:
- v86 with async hda.buffer implementing File-like size and slice(start,end)
- kernel /fs/boot/bzimage and initrd /fs/boot/initrd.img
- SeaBIOS /bios/seabios.bin and VGA BIOS /bios/vgabios.bin
- 8 MiB VGA memory, UART1/UART2, and virtio_console
- the kernel command line recorded in /public/x86-config.json
- the guest twisp-service over virtio-console0 for PTY CONNECT/DATA/RESIZE/CLOSE frames
- virtio-console1 for guest-to-host bridge messages

The browser terminal mode in AnuraOS still relies on the guest twisp-service and the Wisp frame protocol. The new app must carry over that transport/PTY protocol (without Anura window manager, taskbar, desktop, or app registry) to preserve the actual terminal behavior. The v86 onboot event must open /bin/bash --login and attach its output/input to the terminal UI.

## Image build provenance

Anura's build script creates an i386 Alpine rootfs with linux-virt, bash, ncurses, OpenRC, X11-related packages, and its twisp service. It creates a 1 GiB ext4 image, copies the kernel/initramfs, then splits the rootfs into 20 MiB chunks. These generated images are build outputs and are not committed under public/x86images. Reproduce the image build or retrieve the exact matching generated output; do not substitute a generic Alpine image because it will not contain Anura's twisp-service and boot setup.

## OPFS requirements

The OPFS adapter exposes the same FakeFile method names (slice, loadfile, loadchunks, save, resize, delete) expected by the Anura backend. Storage is origin-local, so the Vercel and Cloudflare hostnames each have their own disk. The emulator backend must serialize flushes, flush on a safe interval and pagehide, and surface quota/write failures. Never keep a permanent RAM cache of disk slices.

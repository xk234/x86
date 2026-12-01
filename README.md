# x86

A standalone browser x86 terminal based on the v86 backend used by AnuraOS, rebuilt as an independent static site.

Targets: https://x86-xk.vercel.app and https://x86-xk.pages.dev. Both deployments use this repository; OPFS storage is isolated per origin.

## Current implementation

- Standalone Vite static frontend.
- OPFS virtual disk adapter with bounded reads and writes.
- GitHub Actions workflow to build the Anura-compatible Alpine i386 image.
- Streamed, per-chunk gzip Alpine installation into OPFS.
- No IndexedDB fallback and no unbounded read cache.

The Alpine image build is manual: run **Actions → Build Anura Alpine image** to publish the `alpine` release assets, then use **Install Alpine** on the site. v86 boot and PTY integration are not complete yet.

## Boot assets

The emulator is not started until matching v86, BIOS, Linux kernel, initramfs, and rootfs assets are installed. See docs/BOOT-ASSETS.md. AnuraOS config references Alpine boot and rootfs files that are not present in its checked-in public/x86images directory; do not assume those paths exist.

## Development

No build step. Serve this directory over HTTPS or localhost. Each hostname has its own OPFS disk.

## Licensing

The AnuraOS x86 integration is AGPL-3.0-only. v86 and OS assets retain their upstream licenses; preserve notices when importing them.

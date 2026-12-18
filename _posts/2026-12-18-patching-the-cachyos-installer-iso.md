---
layout: post
title: "Patching the CachyOS ISO to Fix a Broken Installer"
date: 2026-12-18
categories: [linux]
tags: [cachyos, calamares, squashfs, iso]
excerpt:
  "The CachyOS installer can die on a umount call, and patching the live system
  doesn't stick. Here's how to bake the fix into the ISO."
---

The last time I installed CachyOS, the installer died partway through and I had
to patch its Python code by hand on the live USB. I went to install it again,
and the bug is still there in the 261123 ISO:

```text
Command '['umount', '-v', '/tmp/calamares-root-s12ljf8x']' died with <Signals.SIGPIPE: 13>.
```

This time I put the fix in the ISO. Here's how to build one yourself.

## The Bug

CachyOS uses the Calamares installer. The failing line is in
`/usr/lib/calamares/modules/mount/main.py`:

```python
subprocess.check_call(["umount", "-v", root_mount_point])
```

The `-v` makes `umount` print a message. SIGPIPE means it tried to print into a
pipe nobody was reading anymore, so the kernel killed it. `check_call` sees the
failure and the whole install stops. Without `-v` there's nothing to print.

Credit to FelixYoung on the
[CachyOS forum](https://discuss.cachyos.org/t/install-failure-with-unmounting/40130)
for posting the one-line fix.

### If You Only Need to Install Once

You don't need a custom ISO. Boot the stock one, click **Launch installer**, and
wait for the installer window to open. Before you start the install, run this in
a terminal:

```bash
sudo sed -i 's/"umount", "-v"/"umount"/' /usr/lib/calamares/modules/mount/main.py
```

The order matters. The launch button runs `/usr/local/bin/calamares-online.sh`,
which does this before it opens the installer:

```bash
sudo pacman -Sy --noconfirm cachyos-calamares cachyos-installer-libs
```

That downloads a fresh copy of the installer, bug included, and overwrites any
patch you made earlier. It's also why editing the file inside the ISO isn't
enough. The fix has to run again after the download.

## Step 1: Unpack the ISO

You need a Linux machine with about 20GB free. On Arch or CachyOS, install the
tools:

```bash
sudo pacman -S --needed squashfs-tools libisoburn
```

Make a working directory, put the stock ISO in it, and pull out the live
system's compressed filesystem:

```bash
xorriso -osirrox on -indev cachyos-desktop-linux-261123.iso \
  -extract /arch/x86_64/airootfs.sfs stock.sfs
```

Unpack it as root. Without root you lose the file ownership and the live system
comes out broken.

```bash
sudo unsquashfs -d root stock.sfs
```

## Step 2: Add the Fix

Save this as `fix-calamares-umount`. If CachyOS fixes the bug upstream, it does
nothing.

```sh
#!/bin/bash
f=/usr/lib/calamares/modules/mount/main.py
[ -f "$f" ] || exit 0
sed -i 's/"umount", "-v"/"umount"/' "$f"
```

Save this pacman hook as `zz-fix-calamares-umount.hook`. It runs the script
every time pacman installs or upgrades that file.

```ini
[Trigger]
Operation = Install
Operation = Upgrade
Type = Path
Target = usr/lib/calamares/modules/mount/main.py

[Action]
Description = Patching Calamares umount bug...
When = PostTransaction
Exec = /usr/local/bin/fix-calamares-umount
```

Copy both into the unpacked system, then run the script once to patch the copy
that's already there:

```bash
sudo install -Dm755 fix-calamares-umount root/usr/local/bin/fix-calamares-umount
sudo install -Dm644 zz-fix-calamares-umount.hook \
  root/etc/pacman.d/hooks/zz-fix-calamares-umount.hook
sudo chroot root /usr/local/bin/fix-calamares-umount
```

As a backup, I also call the script from the launcher, right after the download:

```bash
sudo sed -i '/^ *sudo pacman -Sy .*cachyos-calamares/a\    sudo /usr/local/bin/fix-calamares-umount' \
  root/usr/local/bin/calamares-online.sh
```

Check that both edits landed:

```bash
grep -n '"umount"' root/usr/lib/calamares/modules/mount/main.py
grep -n -A1 'cachyos-calamares' root/usr/local/bin/calamares-online.sh
```

The first should show `umount` with no `-v`. The second should show the fix
script on the line after the `pacman` command.

## Step 3: Rebuild the ISO

Compress the filesystem again. This is the slow part. It took 11 minutes on my
desktop.

```bash
sudo mksquashfs root airootfs.sfs -noappend -comp xz -Xbcj x86 -b 1M -Xdict-size 1M
```

The ISO carries a checksum of that file, so make a new one:

```bash
sha512sum airootfs.sfs > airootfs.sha512
```

Now write a new ISO with those two files swapped in:

```bash
xorriso -indev cachyos-desktop-linux-261123.iso \
  -outdev cachyos-umountfix.iso \
  -boot_image any replay \
  -map airootfs.sfs /arch/x86_64/airootfs.sfs \
  -map airootfs.sha512 /arch/x86_64/airootfs.sha512 \
  -commit
```

`-boot_image any replay` copies the BIOS and UEFI boot setup from the original.
CachyOS finds its own boot media by the ISO's UUID, so make sure that survived
too. These should match:

```bash
blkid -p -o value -s UUID cachyos-desktop-linux-261123.iso
blkid -p -o value -s UUID cachyos-umountfix.iso
```

## Step 4: Test It and Write It

If you have QEMU and the `edk2-ovmf` package, boot the ISO before you bother
with a USB stick:

```bash
cp /usr/share/edk2/x64/OVMF_VARS.4m.fd vars.fd
qemu-system-x86_64 -enable-kvm -cpu host -smp 4 -m 6G -vga virtio \
  -drive if=pflash,format=raw,readonly=on,file=/usr/share/edk2/x64/OVMF_CODE.4m.fd \
  -drive if=pflash,format=raw,file=vars.fd \
  -drive file=cachyos-umountfix.iso,format=raw,media=disk,snapshot=on
```

![The patched ISO booted to the live desktop in QEMU](/assets/images/posts/cachyos-iso/live-desktop.png)

Then find your USB stick:

```bash
lsblk -o NAME,SIZE,TRAN,MODEL,MOUNTPOINTS
```

Write the ISO to the whole disk, not a partition. This erases everything on it,
so check the device name twice. Replace `sdX` with yours:

```bash
sudo dd if=cachyos-umountfix.iso of=/dev/sdX bs=4M oflag=direct conv=fsync status=progress
```

Read it back to make sure the write was good. No output means it matches:

```bash
sudo cmp -n "$(stat -c %s cachyos-umountfix.iso)" cachyos-umountfix.iso /dev/sdX
```

Clean up the working files when you're done:

```bash
sudo rm -rf root stock.sfs airootfs.sfs airootfs.sha512 vars.fd
```

## What I Tested

I reinstalled `cachyos-calamares` from the network inside a throwaway copy of
the patched system. The new copy arrived with the `-v` and the hook removed it.
The finished ISO boots to the live desktop in QEMU, and the USB stick matches it
byte for byte.

I haven't run a full install from it yet. This also only fixes the `umount`
crash. The person in that forum thread got past it and then hit a separate
`pacstrap` error.

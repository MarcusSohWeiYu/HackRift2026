"""Read-only GATT dump of the glasses: services, characteristics, properties,
values of readable characteristics, then listen on every notify/indicate
characteristic for N seconds (press the capture button meanwhile).

Never writes to the device. Output goes to stdout and gatt-dump.txt.

Usage (run from Terminal.app, not Claude's shell):
    .venv/bin/python gatt_dump.py [listen_seconds]
"""
import asyncio
import sys
import threading
import time

from bleak import BleakClient, BleakScanner

NAME = "HY-16"
OUT = open("gatt-dump.txt", "w")


def crc16_arc(data: bytes) -> int:
    crc = 0
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc


def decode(d: bytes) -> str:
    """Frame guess: a5 | len u16le | type | cmd(2) | seq | plen u16le | payload | crc16-arc le."""
    if len(d) < 6 or d[0] != 0xA5:
        return "?"
    ok = crc16_arc(d[:-2]) == int.from_bytes(d[-2:], "little")
    body = d[3:-2]
    if len(body) >= 6:
        return (f"type={body[0]:02x} cmd={body[1:3].hex()} seq={body[3]:02x} "
                f"payload={body[6:].hex()} crc={'ok' if ok else 'BAD'}")
    return f"body={body.hex()} crc={'ok' if ok else 'BAD'}"


def log(msg: str) -> None:
    print(msg)
    OUT.write(msg + "\n")
    OUT.flush()


async def main(listen: float) -> None:
    log(f"Scanning for {NAME}...")
    dev = await BleakScanner.find_device_by_name(NAME, timeout=15)
    if dev is None:
        log("Not found. Is it on and advertising? Close the phone app and retry.")
        return
    log(f"Connecting to {dev.address}")
    async with BleakClient(dev) as client:
        log(f"Connected. MTU={client.mtu_size}")
        notifiable = []
        for svc in client.services:
            log(f"\n[service] {svc.uuid}  {svc.description}")
            for ch in svc.characteristics:
                props = ",".join(ch.properties)
                log(f"  [char] {ch.uuid}  handle={ch.handle}  ({props})  {ch.description}")
                if "read" in ch.properties:
                    try:
                        v = await client.read_gatt_char(ch)
                        log(f"         value: {v.hex()}  {v!r}")
                    except Exception as e:
                        log(f"         read failed: {e}")
                for d in ch.descriptors:
                    log(f"         [desc] {d.uuid}  handle={d.handle}")
                if "notify" in ch.properties or "indicate" in ch.properties:
                    notifiable.append(ch)

        t0 = time.time()

        def handler(ch):
            return lambda _, data: log(f"  +{time.time() - t0:6.2f}s  {ch.uuid[:8]}  {data.hex()}  [{decode(bytes(data))}]")

        for ch in notifiable:
            try:
                await client.start_notify(ch, handler(ch))
            except Exception as e:
                log(f"start_notify {ch.uuid} failed: {e}")
        log(f"\nListening on {len(notifiable)} notify chars for {listen:.0f}s. "
            "Before each action, type what you'll do (e.g. 'photo') and press Enter.")
        t0 = time.time()

        def marks():  # daemon thread so a pending readline doesn't block exit
            for line in sys.stdin:
                log(f"  +{time.time() - t0:6.2f}s  MARK: {line.strip()}")

        threading.Thread(target=marks, daemon=True).start()
        await asyncio.sleep(listen)
    log("Done.")


if __name__ == "__main__":
    asyncio.run(main(float(sys.argv[1]) if len(sys.argv) > 1 else 30.0))

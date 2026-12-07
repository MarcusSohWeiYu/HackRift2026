"""Bounded experiment: try to start video recording by sending a well-formed
`0e03` ("recording state") frame on the normal command channel.

Guardrails:
- Writes ONLY to char 0003 (command channel). Never to the 7777 (possible OTA) char.
- Only cmd 0e03, payload 01 (on) and 00 (off). At most 4 "on" attempts.
- Stops at the first response from the glasses; if recording turns on, sends "off" after 5 s.

Frame: a5 | len u16le | type | cmd(2) | seq | plen u16le | payload | crc16-arc le
Run from Terminal.app (Bluetooth permission). Close the Hyper app first.
Output: stdout + try-record.txt
"""
import asyncio
import sys
import time

CMD_CHAR = "03000300-0000-2000-8000-009278563412"
EVT_CHAR = "02000200-0000-2000-8000-009178563412"
NAME = "HY-16"
TYPES = [0x01, 0x02, 0x03, 0x04]  # 05 = device events; try the others


def crc16_arc(data: bytes) -> int:
    crc = 0
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xA001 if crc & 1 else crc >> 1
    return crc


def frame(ftype: int, cmd: bytes, seq: int, payload: bytes) -> bytes:
    body = bytes([ftype]) + cmd + bytes([seq]) + len(payload).to_bytes(2, "little") + payload
    head = b"\xa5" + len(body).to_bytes(2, "little") + body
    return head + crc16_arc(head).to_bytes(2, "little")


def selftest() -> None:
    # frames captured from the glasses in BLE run 2
    assert frame(0x05, b"\x0e\x03", 0x60, b"\x01").hex() == "a50700050e0360010001ae8c"
    assert frame(0x05, b"\x0e\x03", 0x61, b"\x00").hex() == "a50700050e03610100006eb0"
    assert frame(0x05, b"\x09\x03", 0x5c, b"\x0b\x00").hex() == "a508000509035c02000b001dad"


async def main() -> None:
    from bleak import BleakClient, BleakScanner

    out = open("try-record.txt", "w")

    def log(msg: str) -> None:
        print(msg)
        out.write(msg + "\n")
        out.flush()

    events: list[bytes] = []
    t0 = time.time()

    def on_evt(_, data: bytearray) -> None:
        events.append(bytes(data))
        log(f"  +{time.time() - t0:6.2f}s  <- {bytes(data).hex()}")

    log("Scanning up to 30 s (by name HY-16 or manufacturer id 0x5348)...")
    dev = await BleakScanner.find_device_by_filter(
        lambda d, adv: (adv.local_name or d.name) == NAME or 0x5348 in adv.manufacturer_data,
        timeout=30,
    )
    if dev is None:
        log("HY-16 not found. Force-quit the Hyper app / turn off iPhone Bluetooth and retry.")
        return
    async with BleakClient(dev) as client:
        await client.start_notify(EVT_CHAR, on_evt)
        log("Connected, listening. Quiet period 3 s...")
        await asyncio.sleep(3)
        seq = 1
        for ftype in TYPES:
            f = frame(ftype, b"\x0e\x03", seq, b"\x01")
            events.clear()
            log(f"  +{time.time() - t0:6.2f}s  -> type={ftype:02x} {f.hex()}")
            await client.write_gatt_char(CMD_CHAR, f, response=True)
            seq += 1
            await asyncio.sleep(4)
            if events:
                log(f"Glasses responded to type {ftype:02x}. Stopping attempts.")
                if any(e[4:6] == b"\x0e\x03" and e[-3] == 0x01 for e in events):
                    log("Looks like recording turned ON. Recording 5 s, then sending OFF.")
                    await asyncio.sleep(5)
                    off = frame(ftype, b"\x0e\x03", seq, b"\x00")
                    log(f"  +{time.time() - t0:6.2f}s  -> {off.hex()}  (off)")
                    await client.write_gatt_char(CMD_CHAR, off, response=True)
                    await asyncio.sleep(4)
                break
        else:
            log("No response to any attempt.")
    log("Done.")


if __name__ == "__main__":
    selftest()
    if "--selftest" in sys.argv:
        print("selftest ok")
    else:
        asyncio.run(main())

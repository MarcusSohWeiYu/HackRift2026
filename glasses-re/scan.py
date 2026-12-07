"""BLE scan: list nearby devices with name, RSSI, manufacturer data and service UUIDs.

Usage: .venv/bin/python scan.py [seconds]
"""
import asyncio
import sys

from bleak import BleakScanner


async def main(timeout: float) -> None:
    found = await BleakScanner.discover(timeout=timeout, return_adv=True)
    rows = sorted(found.values(), key=lambda da: -da[1].rssi)
    for dev, adv in rows:
        name = adv.local_name or dev.name or "?"
        mfr = {f"0x{k:04x}": v.hex() for k, v in adv.manufacturer_data.items()}
        print(f"{adv.rssi:>4} dBm  {dev.address}  {name}")
        if mfr:
            print(f"           mfr: {mfr}")
        if adv.service_uuids:
            print(f"           svc: {adv.service_uuids}")


if __name__ == "__main__":
    asyncio.run(main(float(sys.argv[1]) if len(sys.argv) > 1 else 10.0))

# Nebular 346Y-N communication notes

## Separate the two interfaces

The Handy Link app's server URL and the physical label's communication link are different layers. A web server on a laptop does not automatically provide the radio hardware or protocol needed to update an electronic-paper label.

## Current project boundary

The owner has one Nebular 346Y-N label and a Windows 11 Lenovo Legion laptop. No Hanshow gateway or access point has been confirmed.

The label's NFC feature should not be assumed to provide full screen-programming capability. NFC may support limited service, provisioning, or maintenance actions, depending on firmware and vendor tooling. A phone reading an NFC tag is not proof that it can rewrite the display.

## Next steps

1. Obtain the exact model datasheet and supported-interface specification from Hanshow.
2. Ask whether this specific 346Y-N SKU supports direct NFC content updates, and request the documented command/API if it does.
3. Ask what radio access point or commissioning hardware is required for 2.4 GHz ESL updates.
4. Use only documented interfaces and a label you own or are authorised to test.
5. Capture and document results before implementing any device driver.

## Do not assume

- That Bluetooth is the label's display-update transport.
- That NFC can write arbitrary images or prices.
- That a generic 2.4 GHz USB adapter can replace a vendor access point.
- That the Handy Link server URL is the same as the label's radio gateway.

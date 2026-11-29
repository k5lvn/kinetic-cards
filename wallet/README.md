# Apple Wallet business cards

Each Wallet pass contains one business’s name, services and contact details. Its QR code opens that business’s Kinetic Cards page. The Home Screen shortcut opens the directory.

To connect a pass issued by a Wallet provider, set that card’s entry in `apple-passes.js` to its HTTPS pass URL. Use its full catalogue route as the key, for example `customer/mg-scaffolding`. Leave unissued cards out of the map.

To issue passes yourself, use Node.js, OpenSSL, ImageMagick (`convert`) and `zip`. Set `PASS_CERT_FILE`, `PASS_KEY_FILE` and `PASS_WWDR_FILE` to local PEM file paths for your Apple Pass Type ID certificate, its private key and the Apple WWDR intermediate that issued it. Keep the private key outside the repository.

Run `node scripts/build-wallet-passes.cjs /path/to/new-output` from the checkout. The command reads the website catalogue, gives each card its own stable serial number and produces five signed passes plus a URL map. Host the passes with the content type `application/vnd.apple.pkpass`. The generated map assumes the passes are served from this site's `/wallet/` folder. For a separate pass host, use its HTTPS URLs instead. Publish the map after the signed files are available and check the Add preview on an iPhone.

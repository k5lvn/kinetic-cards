# Apple Wallet business cards

A signed pass and its barcode identify one business. The barcode uses the same single-card link as that business’s Share button.

Set an individual card’s wallet.apple or wallet.google field in the private catalogue to its issued pass URL. Seal the catalogue after changing it.

To issue Apple passes yourself, use Node.js, OpenSSL, ImageMagick (convert) and zip. Set PASS_CERT_FILE, PASS_KEY_FILE and PASS_WWDR_FILE to the paths of your Apple Pass Type ID PEM certificate, PEM private key and Apple WWDR intermediate. Build into a new private directory outside the checkout.

    node scripts/build-wallet-passes.cjs /private/new-passes < /private/owner-code

Keep the generated pass map private. Host individual passes on your pass provider with the application/vnd.apple.pkpass content type and set each card's wallet.apple field to its own URL. The pass contains the recipient link, so publish passes only through a service that controls access to each pass. Check the Add preview on an iPhone before distributing passes.

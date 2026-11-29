# Kinetic Cards

The home page unlocks the owner's encrypted collection. A shared card loads one record, and its share, shortcut and review actions stay with that business. The previous SH Plumbing link redirects to its single-card page. Other legacy catalogue links have been retired.

Keep the owner code and exported JSON outside this public repository. To update a card, export the collection to a private working directory, edit the JSON, and seal it again. Preserve each card's existing sharePath when updating it.

    node scripts/seal-catalog.cjs export /private/catalog.json < /private/owner-code
    node scripts/seal-catalog.cjs publish /private/catalog.json < /private/owner-code

Publish the updated sealed files together. When retiring a card or rotating its link, also remove its previous sealed file. Never commit the exported catalogue or owner code. Each protected card link includes its own decryption key in the URL fragment. The SH Plumbing card is public for compatibility with the link already distributed.

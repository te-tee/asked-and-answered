# Proof of release

A disclosure log is only worth something if people can trust it says what was sent. Proof of release lets anyone check
that a published answer is word for word what the council released, with personal details removed in plain sight and
nothing else changed.

## How it works

1. **At Send.** What was released is cut into pieces: each sentence, and each personal detail on its own. Each piece is
   hashed with its own random salt, and the hashes are folded into one fingerprint (a Merkle root). The fingerprint goes
   into the **release log** and at the end of the reply, so the requester holds it too.
2. **The release log.** Every fingerprint, in order, each entry chained to the one before by a hash, as Certificate
   Transparency does for web certificates. Nothing edits or removes an entry, so a quiet rewrite breaks the chain.
3. **At Publish.** The disclosure page shows each kept piece with its salt, and only the hash of each removed one,
   marked "name removed" and so on. Its receipt is on the page.
4. **Anyone checks.** Paste the receipt at the [check page](https://te-tee.github.io/asked-and-answered/#verify). The
   browser rebuilds the fingerprint from the page's own words and compares it with the log entry and, for the
   requester, with the one in their reply. Nothing is sent anywhere.

## What it proves, and what it doesn't

- **Proves:** the page's words are the released words, in the same order, except the pieces marked removed. Changing
  one word, one salt, the order, or removing a piece quietly gives a different fingerprint.
- **Keeps private:** a removed piece shows only its hash. Its salt stays with the council, so a short detail such as a
  name can't be found by hashing guesses.
- **Doesn't prove:** that what was released was right, or complete. It binds the page to the release, not the release
  to the truth.
- **Answers sent before this existed** get their fingerprint when published, and the page says so ("hasn't changed
  since it was published") instead of claiming it matches what was sent.
- **A detail found only at publishing** removes its whole sentence, since a piece can't be split after its fingerprint
  is logged. The page marks the sentence as removed.

Plain SHA-256 hashes, no zero-knowledge circuits: anyone can recompute them with any SHA-256 tool. The code is
[src/engine/receipt.js](../src/engine/receipt.js) and [src/releaseLog.js](../src/releaseLog.js); the tests are
[test/receipt.test.js](../test/receipt.test.js) and the send-and-publish test in
[test/answer.test.js](../test/answer.test.js).

## Try it

In the [sandbox](https://te-tee.github.io/asked-and-answered/), open FOI-5, **Publish to disclosure log**, then open
the page: the check shows 6 pieces kept and 3 removed (a name, a phone number and an email), the tree they fold into,
and the log entry. **Check it as a member of the public** opens the paste page with that receipt.

## Check it without our code

[scripts/verify-receipt.mjs](../scripts/verify-receipt.mjs) rebuilds the fingerprint with Node's built-in SHA-256 and
none of the app's code, so you don't have to trust the app to check the app. The rules it follows are written at its
top. A receipt from the sandbox's FOI-5 page is in [docs/demo/sample-receipt.json](demo/sample-receipt.json):

```
node scripts/verify-receipt.mjs docs/demo/sample-receipt.json
node scripts/verify-receipt.mjs receipt.json --root <the fingerprint in your reply>
```

Change one word of a kept piece in the file and it prints NOT OK.

## End to end on a site

1. **Send.** Open "All consultant contracts signed in 2025", press **Draft answer**, then **Send to requester**. The
   reply on the request ends with "Fingerprint of what we released: …", followed by its release log entry.
2. **Publish.** Press **Publish to disclosure log**. The preview's last line is the proof of release; press
   **Publish**. The panel now shows the same fingerprint and its tree, labelled "what the public can check", with a
   link to the check page. It doesn't say "Matches" itself: the council controls that screen, so the check that counts
   runs outside it. Open the page: its last section is **Proof of release**, with the receipt in a code block.
3. **Check.** Copy the receipt into the [check page](https://te-tee.github.io/asked-and-answered/#verify), with the
   fingerprint from the reply in the second box. It says **Matches** and shows the pieces and the tree. Or save the
   receipt as a file and run the script above.

Done on the production install on 21 Dec 2026, on FOI-229:

| Step | What it showed |
| --- | --- |
| Send | ![The reply ends with its fingerprint and release log entry 7](img/live-proof-reply.png) |
| Publish | ![The page's Proof of release section, with the same fingerprint and the receipt](img/live-proof-page.png) |
| Check | ![The check page: Matches, 3 pieces, entry 7, logged when it was sent](img/live-proof-check.png) |

# Submission checklist

Entries close **Tuesday, December 22, 2026 at 12:00 PT (21:00 Berlin)**. Each step here needs your own accounts, so
it's yours to do. Steps 1 to 3 take a few minutes; leave the most time for the video.

## Ship check for round 9 (20 to 22 Dec), do this first

The steps below the line are from the first release and still hold. These are the new ones, in order. Each needs your
own accounts, so they're yours to do.

1. **Merge #75 to #81 in order**, each with **Create a merge commit**, and press **Delete branch** after each one.
   Each is built on the one before, and deleting the merged branch makes GitHub move the next one onto main. If it
   doesn't, edit the next pull request and set its base to `main`. #74 (the video script) can merge any time.
2. **Deploy and upgrade production.** No new scopes, so no new approval is needed. There is one new module, the
   workflow validator.
   ```bash
   git checkout main && git pull
   npm ci && npm --prefix ui ci && npm test && npm run build
   forge deploy -e production
   forge install --upgrade -e production -p Jira
   forge install --upgrade -e production -p Confluence
   ```
3. **On a clean site**, in Jira settings > Apps > Asked & Answered: **Load the demo again**, then **Run the check**
   under **Check this site**. Expect 10 of 10. The reload also adds the four teams that scene 4 needs.
4. **Parts and teams.** Open "Cyber attacks on the council 2021-2025": the AI check should read "2 of 4 parts
   answered before · 2 new". Press **Ask the teams**: two sub-tasks appear, for IT and digital and for Finance. If it
   says the project has no sub-task type, add one under the project's work types and try again.
5. **Check the proof with Claude** (Settings, AI checks): press **Run it** and keep the page open. It makes about 300
   checks, a few at a time, so allow 10 to 20 minutes. Then press **Copy results** and paste them to me.
6. **Blind judging**: the 100 pairs on the judging page I sent. Copy the results and paste them to me. I'll score
   both runs, write them into the proof pages and update the judges' page.
7. **Optional, about 2 minutes:** in the requests project's workflow, open **Resolve**, choose **Validators**, then
   **Add**, and pick **Parts sent to teams are answered**. A request then can't be resolved while a part is with a
   team.
8. **Rovo and MCP on production.** Ask the Records Officer "Are we on track with our deadlines?". Search Rovo for
   "pothole compensation". For MCP, follow [docs/demo/MCP.md](demo/MCP.md): turn on Tools for both app rows,
   connect Claude Code, and ask its three questions. Screenshot `/mcp` showing 12 tools, and one answer, and paste me
   the three answers.
8b. **Proof of release on production.** Follow "End to end on a site" in [docs/PROOF-OF-RELEASE.md](PROOF-OF-RELEASE.md)
   after **Load the demo again**. Screenshot the reply with its fingerprint, the page's Proof of release section, and
   the check page saying Matches, and paste me the receipt.
9. **Real-site screenshots**, if you have time: the desk, the cyber request after **Ask the teams**, Barnet's city,
   the portal with two questions, and Rovo. Send them to me and I'll swap them for the sandbox ones in the README and
   Devpost.
10. **Record the video** from docs/DEMO_SCRIPT.md (about 3:56). Upload it to YouTube as public and put the link in Devpost.
11. **Submit by 22 Dec, 15:00 Berlin**, which leaves six hours before entries close at 21:00 Berlin.

---

## 1. Merge the pull requests

#1 to #42 are merged. Merge #43 to #54 into main in order, each with **Create a merge commit**. Each one contains the
ones before it, so a squash merge would make the next one conflict. If you'd rather keep it short, merging #54 alone
brings in everything and you can close the others.

## 2. Turn on the sandbox site

Repository **Settings > Pages > Build and deployment > Source: GitHub Actions**. The next push to main (or
**Actions > Sandbox on GitHub Pages > Run workflow**) publishes https://te-tee.github.io/asked-and-answered/.
Open it once to check the tour runs.

## 3. Get a demo site

```bash
npm install -g @forge/cli@latest
forge login
forge site provision
```

`forge login` asks for your Atlassian email and an API token from id.atlassian.com. The demo site has Jira, Jira
Service Management, Confluence and Rovo, and stays active for 90 days.

## 4. Deploy and install

From the repository folder, on main after merging:

```bash
npm install && npm --prefix ui install && npm test && npm run build
forge register                       # once; commit the changed app.id in manifest.yml
forge deploy -e development
forge install -d -p Jira -e development
forge install -d -p Confluence -e development
```

If the app is already installed from the earlier version, run the two install lines with `--upgrade` instead. The new
`llm` module (Claude through Forge LLMs) and the `storage:app` scope (other councils' answers) are a change of
permissions, so approve the upgrade once in Jira settings >
Apps > Manage apps if the site asks.

When the install shows the scopes, read them before you confirm: they're the ones in `manifest.yml`.

## 5. Check Runs on Atlassian

```bash
forge eligibility -e development
```

If it passes, the video and the write-up can say "Runs on Atlassian". If it doesn't, send me what it printed.

## 6. Try it on the site

Jira settings > Apps > Asked & Answered > **Load the demo**, then press **Run the check** under **Check this site**.
Send me a screenshot of the result: if all ten pass, I'll swap the sandbox picture in the README for yours, so the
README shows a pass on a real site. If any fail, the line under it says why. Then walk "Test it as a judge" in the
README. Check
these first, because they're the parts that only a real site can show: the AI check box on "All consultant contracts
signed in 2025" (real Claude, not the sandbox's stand-in), the *Asked before* label in a request's right-hand panel,
the large draft dialog, the portal search on the request form, **Send a test request** in settings (the new request
should be on the desk marked *New today*, and within a few seconds Jira's own queue should show it labelled
`answered-before` with an internal note from the app), and the Records Officer in Rovo. If the demo was loaded before this
version, press **Load the demo again** first.
To check it works beyond the demo, in settings pick a service project of your own under **Your records project**, then
**Read past replies**.
Then connect Teamwork Graph (README, Deploy, step 8) and search Rovo for "pothole compensation". If both neighbouring
councils' answers show, tell me and I'll move the connector to "seen live" in [JUDGES.md](../JUDGES.md); if not, send
me what **Settings > Other councils' answers** says under Rovo.
Tell me anything that looks wrong, with a screenshot if you can, and I'll fix it.

## 7. Share the installation link

[Developer console](https://developer.atlassian.com/console/myapps/) > Asked & Answered > **Distribution** > start
sharing. The form asks about privacy and security; the answers are yours to give. What's true of the code: it stores
nothing outside the Atlassian site, makes no outside calls, keeps settings in an app property and request records in
issue properties, writes Confluence pages only when an officer presses Publish, and sends request text to Claude only
through Forge LLMs, on Atlassian's platform. Copy the installation link.

## 8. Record the video

Follow [DEMO_SCRIPT.md](DEMO_SCRIPT.md). Upload to YouTube as **public**, under 5 minutes.

## 9. Submit on Devpost

Copy from [DEVPOST.md](DEVPOST.md), fill in the video and installation links, choose **Apps for Specialized
Industries**, tick **Best Rovo Agent**, **Best app with Atlassian MCP** and **Best Teamwork Graph Integration**, and add the GitHub link. Read the rules
and terms on the submission form before you agree to them, then submit before the deadline.

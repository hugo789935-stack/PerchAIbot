# Security

_Last updated: 3 December 2026_

## How PerchBot is protected

- PerchBot's database and backups are on a server in Frankfurt, Germany, that only Perch AI's team can reach. The server opens no port to the internet: this website, the reports console and the admin dashboard are reached through Cloudflare.
- PerchBot removes API keys, passwords, tokens and card numbers from text before it stores anything, and AutoMod deletes public messages that contain them.
- The reports console for the Perch AI team needs a personal access key. Keys are read-only, can be given an expiry date, are limited to 120 requests a minute, and every use is logged.
- The admin dashboard opens only for the bot's owners, after they sign in with Discord. Every change made there is logged with who made it.
- Bug checks run in a separate sandbox, signed in with a Perch test account and never a member's account, and the sandbox cannot reach PerchBot's database.

## Reporting a vulnerability

If you find a security problem in PerchBot, this website or the staff tools, write to support@perchai.app with "Security" in the subject. Include what you found, the steps to see it and what an attacker could do with it. Do not send other members' personal data: describe it instead.

We confirm that we received your report within 7 days, keep you posted while we fix it, and credit you once it is fixed if you want.

## Good-faith research

We will not take legal action against good-faith research that follows these rules:

- Test only with your own Discord account and your own data. Never read, change or delete other members' data, and stop as soon as you reach any.
- Don't disrupt the server or its members: no spam, no load tests and no automated scanning against PerchBot in Discord.
- Don't try to trick members or the team (phishing, social engineering), and leave Discord's own systems alone.
- Give us 90 days to fix a problem before you tell anyone else.

## What this covers

- PerchBot in the Perch AI Discord server.
- perchaibot.com, app.perchaibot.com, api.perchaibot.com and admin.perchaibot.com.

Perch AI's products (Perch AI Web, Perch Terminal, Perch CLI and cloud agents, at perchai.app) are not covered here: write to support@perchai.app and say which product it is about. Discord has its own program for Discord itself.

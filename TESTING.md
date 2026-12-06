# Testing on 3 laptops

Headphones for everyone or it echoes.

**On the live site:** just open https://snikisnak.onrender.com/, works from any Wi-Fi.

**On the same Wi-Fi:**
1. host laptop: `npm run dev`, allow Node through the firewall on private networks
2. everyone opens the `https://<ip>:5173` address Vite prints as Network, and clicks past the certificate warning
3. host a heist, share the code

**Checking voice:**
- allow the mic when the browser asks
- the mic bar in the lobby should move when you talk
- hold V (or turn push-to-talk off), your card should bounce on the other screens
- press T, type something, Enter: it should show bottom right on every screen (and over your head in a level). typing W or Tab in the box shouldn't move you or open the plan
- M mutes

**If something's off:**
- page won't open: firewall, or the Wi-Fi blocks laptops from seeing each other, use a hotspot
- no mic prompt: it has to be https, check the mic icon in the address bar
- game froze: the server stopped, run it again and make a new room

**Alone on one computer:** open two tabs with `?fakemic=1&debug=1`, it beeps instead of using the mic.

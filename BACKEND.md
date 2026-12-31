# MyEvent backend (staged, deploy sirf manzoori ke baad)

Kya hai: `functions/index.js` mein 2 server functions:
- `createMember`: member account server par banta hai (owner ka plan/approval server check karta hai).
- `resetMemberPassword`: owner apne member ka password badal sakta hai (purane sessions band).

Password hamesha Firebase Auth mein salted hash (scrypt) ban kar rehta hai. Firestore mein kabhi nahi jata.

Zaroorat: Firebase project ko **Blaze (pay-as-you-go)** plan par karna hota hai. Ye paid hai, isliye manzoori ke baghair na karein.
Is ke baad budget alert lagayein.

Deploy (owner ke computer/Termux se, token chat mein na bhejein):
1. `npm i -g firebase-tools` phir `firebase login`
2. `cd functions && npm install`
3. `firebase deploy --only functions`
4. App mein Admin panel: "Server Backend ON" flag chalu karein (jab tak off hai, purana tareeqa chalta hai).
5. Jab sab theek chale, tab rules se client-side member creation band ki jaye (alag, manzoori ke saath).

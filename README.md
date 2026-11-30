# MyEvent 📸

Wedding photography events, crossing aur reminders ka app (PWA, Android WebView mein bhi chalta hai).

## Features
- Dashboard: aaj / is hafte ke events, meri crossing, agla event countdown
- Crossing: jo events dusron ne mujhe bheje (qubool / radd)
- Mere Events: personal events, "kis ko baithana hai" ke hisab se
- Har event par bannay ki tareekh aur waqt
- Multi-account: email se invite, dono ek dusre ko crossing bhej sakte hain
- Calendar: booked / khali tareekh, aur double booking ki warning
- Photography: Nikah, Mehndi, Barat, Walima etc., gear checklist, reminder

## Chalana
```
python3 -m http.server 8080
```
Phir browser mein `http://localhost:8080` kholo. Firebase na ho to demo mode chalta hai.

## Do accounts ke liye Firebase (free)
1. console.firebase.google.com mein project banao
2. Authentication mein Email/Password on karo
3. Firestore Database banao, `firestore.rules` ka content Rules mein paste karo
4. Web app add karo aur config `firebase-config.js` mein paste karo
5. Hosting ke liye GitHub Pages ya Firebase Hosting use karo

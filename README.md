# MyEvent

Wedding photography events, crossing aur reminders ka app (web + Android APK).

## Features
- Dashboard: aaj / is hafte ke events, meri crossing, agla event
- Naya event: pehle poochta hai (apna event / crossing mili hai / crossing dena hai), saari fields optional
- Crossing: email se invite, samne wala Qubool / Radd karta hai
- Calendar: booked aur khali tareekhein, double booking ki warning
- Reminder (phone notification): 1 din pehle subah 9, event wale din raat 12, subah 9, dopahar 3
- Light / Dark theme

## Files
- `index.html`, `style.css`, `app.js`: app
- `firebase-config.js`: apni Firebase keys yahan (is file ko update karte waqt na badlein)
- `firestore.rules`: Firestore ke Rules tab mein paste karein
- `android.sh`, `make_icon.py`, `.github/workflows/main.yml`: GitHub Actions se APK banate hain

## Browser mein chalana
```
python3 -m http.server 8080
```

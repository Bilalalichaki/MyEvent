/* Google Sign-In (native Android) -> Firebase credential */
import { Plug } from './utils.js';

/* Firebase Console > Authentication > Sign-in method > Google > "Web SDK configuration" ka Web client ID yahan paste karein.
   Agar google-services.json mein oauth_client maujood ho to khali chhor sakte hain. */
export const WEB_CLIENT_ID = '';

export const googleNative = () => { const AU = Plug('ApkUpdater'); return !!(AU && AU.googleSignIn); };

export async function googlePick() {
  const AU = Plug('ApkUpdater');
  if (!AU || !AU.googleSignIn) throw new Error('Google login sirf Android app mein chalta hai');
  return AU.googleSignIn({ webClientId: WEB_CLIENT_ID });
}

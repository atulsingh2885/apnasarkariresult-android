# ApnaSarkariResult – Android App Starter

यह पहला मोबाइल ऐप इंटरफेस है। इसे वेबसाइट से अलग red/white mobile design में बनाया गया है।

## अभी क्या काम करता है
- मौजूदा Supabase `updates` table से published अपडेट पढ़ना
- Latest Job, Result, Admit Card, Answer Key, Admission, Syllabus फ़िल्टर
- Search
- PWA manifest और service worker का शुरुआती सेटअप

## अभी क्या बाकी है
- Practice Quiz / Mock Test / Scheduled Live Test का database और admin module
- Firebase Cloud Messaging push notifications
- App icon के final PNG assets और APK packaging/signing
- APK download को वेबसाइट पर जोड़ना

## सुरक्षा
- इसमें केवल website में मौजूद Supabase URL और publishable key है।
- Supabase Secret / service_role key कभी मोबाइल ऐप में न रखें।
- Quiz के सही जवाब और स्कोर server-side सुरक्षित तरीके से जाँचे जाने चाहिए।

## APK बनाने की योजना
पहले इस PWA को HTTPS पर host और test करेंगे। फिर Android phone के browser से PWABuilder जैसे packaging workflow द्वारा Android package तैयार करेंगे। APK बनने और वास्तविक फोन पर test होने से पहले इसे तैयार APK न मानें।

इस starter में Quiz और Notifications के बटन अभी placeholder हैं; backend बनने के बाद सक्रिय होंगे।

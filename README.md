# منصة نادي نبراس — جامعة أم القرى

نبراس.. وعيٌ يحمي وأثرٌ يبقى

## الملفات
| الملف | وظيفته |
|---|---|
| `index.html` | كل الصفحات: الرئيسية، من نحن، برنامج النادي، اطلب المساعدة، القادة، اللجان، الفعاليات، التسجيل، حسابي، الإدارة |
| `style.css` | التصميم: بترولي #00676E وذهبي #B08B44 من شعار النادي، خط Tajawal |
| `app.js` | منطق المنصة (اللجان والأدوار والمستشار والمشرفة في أول الملف) |
| `plan.js` | برنامج النادي 1448هـ منقول من الخطة السنوية (62 فعالية) |
| `firebase-config.js` | إعدادات Firebase — فاضي = وضع تجريبي |
| `assets/img/` | شعار النادي الرسمي (ملوّن وأبيض) والأيقونات |

## التشغيل الحقيقي
1. أنشئ مشروع Firebase جديد لنبراس، وفعّل **Authentication ← Email/Password** و **Firestore**.
2. أضف Web App وانسخ الـ config في `firebase-config.js`.
3. انسخ قواعد Firestore نفسها من مشروع الجوالة والصقها في **Firestore ← Rules** ثم Publish (نفس المجموعات: users, announcements, tweets, stats, chat, points, events).
4. في **Authentication ← Settings ← Authorized domains** أضف دومين GitHub Pages.
5. أول حساب رئاسة: سجّل من المنصة، ثم من Firestore افتح `users/{uid}` وعدّل `role = "president"` أو `"vp"` و `approved = true` و `public = true`.
6. ارفع الملفات على مستودع GitHub وفعّل Pages من الفرع `main`.

## تحديث برنامج النادي
عدّل `plan.js` (كل فعالية: الاسم، التاريخ، الوقت، المكان، الفصل، الحالة `done`)، وارفع رقم `version.txt` ورقم `?v=` في `index.html` عشان الأجهزة تحمّل النسخة الجديدة.

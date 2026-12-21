# راهنمای ساخت APK اندروید

این مخزن یک بازی React و Vite است که با Capacitor برای اندروید بسته‌بندی می‌شود.

شناسهٔ برنامه در `capacitor.config.json` برابر `com.neroseventin.chickenbird` است. پس از انتشار، این شناسه و کلید امضا را برای نسخه‌های بعدی عوض نکنید.

## ساخت APK آزمایشی Debug

Workflow به نام **Build Android APK** بعد از تغییرات مرتبط روی شاخهٔ `main` اجرا می‌شود و از بخش **Actions** هم می‌توان آن را دستی اجرا کرد. پس از پایان موفق، Artifact با نام `flying-chicken-debug-apk` را دریافت کنید. این فایل برای آزمایش نصب است و نسخهٔ انتشار امضاشده نیست.

## ساخت keystore برای انتشار

کلید را روی رایانهٔ خود بسازید و دست‌کم دو نسخهٔ پشتیبان امن از آن و رمزهایش نگه دارید. اگر کلید گم شود، امضای به‌روزرسانی‌هایی که به همان کلید نیاز دارند ممکن نیست. keystore یا رمزهای آن را به مخزن، چت یا فایل عمومی اضافه نکنید.

در PowerShell ویندوز، پس از نصب JDK که ابزار `keytool` دارد، این دستور را اجرا کنید. `keytool` رمز keystore و رمز کلید را تعاملی می‌پرسد؛ رمزها را در خط فرمان ننویسید.

```powershell
keytool -genkeypair -v `
  -keystore "$env:USERPROFILE\chickenbird-upload-key.jks" `
  -storetype JKS -keyalg RSA -keysize 3072 -validity 10000 `
  -alias chickenbird
```

## ثبت امن GitHub Secrets

مخزن را در GitHub باز کنید و بروید به **Settings → Secrets and variables → Actions → New repository secret**. چهار Secret زیر را جداگانه اضافه کنید:

- `ANDROID_KEYSTORE_BASE64`: برای کپی‌کردن نسخهٔ Base64 کلید در Clipboard محلی، دستور زیر را در PowerShell اجرا کنید و خروجی Clipboard را مستقیماً در فرم Secret بچسبانید. کلید یا خروجی را در چت نفرستید و در فایل متنی ذخیره نکنید.

  ```powershell
  $keyPath = "$env:USERPROFILE\chickenbird-upload-key.jks"
  Set-Clipboard -Value ([Convert]::ToBase64String([IO.File]::ReadAllBytes($keyPath)))
  ```

- `ANDROID_KEYSTORE_PASSWORD`: رمز keystore.
- `ANDROID_KEY_ALIAS`: نام alias؛ در دستور بالا `chickenbird` است.
- `ANDROID_KEY_PASSWORD`: رمز خود کلید.

رمزها را فقط در فرم GitHub Secrets وارد کنید، نه در چت یا فایل‌های مخزن. پس از ثبت Secret مربوط به Base64، Clipboard را پاک یا با مقدار دیگری جایگزین کنید.

## ساخت نسخهٔ Release

پس از ثبت هر چهار Secret، از **Actions → Build signed Android release APK → Run workflow** اجرا کنید. Workflow شناسهٔ برنامه، امضای APK با `apksigner` و گواهی امضاکننده را بررسی می‌کند و فایل را با نام Artifact `flying-chicken-release-apk` برای ۱۴ روز نگه می‌دارد.

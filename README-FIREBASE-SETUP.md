# Mohana Aari Work — Firebase booking & admin upgrade

This update keeps the original gallery pages and adds customer bookings, photo upload, a Firebase-powered admin dashboard, payment tracking and WhatsApp message links.

## Important: connect your own Firebase project first

The ZIP includes your supplied Firebase Web App configuration. The Firebase initialization check has been corrected. You still need to set your real admin email and publish the matching security rules before using the live booking system.

### 1. Create Firebase project

1. Open https://console.firebase.google.com/ and create a project.
2. In Project settings → General → Your apps, add a **Web app**.
3. Copy the Firebase web configuration into `firebase-config.js` (replace all `YOUR_...` values).
4. In `firebase-config.js`, set `ADMIN_EMAIL` to the exact email address you create in Firebase Authentication. The current value `youradmin@gmail.com` is only a placeholder.
5. Set `BUSINESS_WHATSAPP` to your WhatsApp number with country code and digits only. It is currently set to the number already displayed on the original website.

### 2. Enable sign-in and create the admin

1. Firebase Console → Authentication → Get started → Sign-in method.
2. Enable **Email/Password**. Do not enable public account creation in this website; the admin user is created by you in the Firebase console.
3. Authentication → Users → Add user. Create the admin with the exact `ADMIN_EMAIL` and a strong password.
4. Keep the password private. Do not put it in any project file.

### 3. Enable Firestore and Storage

1. Build → Firestore Database → Create database.
2. Build → Storage → Get started.
3. In `firestore.rules`, replace `YOUR_ADMIN_EMAIL@example.com` with the exact admin email.
4. In `storage.rules`, replace `YOUR_ADMIN_EMAIL@example.com` with the same exact admin email.
5. Publish the Firestore and Storage rules. These rules let visitors create validated booking requests and upload small image references; only the configured admin can read bookings and manage orders.

### 4. Run locally

Firebase web modules need to be served from localhost or HTTPS (opening `index.html` directly with `file://` will not work).

Install Node.js, then from this project folder run:

```bash
npx serve .
```

Open the local URL printed by the command. Test a booking, then open `/admin.html` and sign in with the admin account.

### 5. Publish the website with Firebase Hosting

Install the Firebase CLI and sign in:

```bash
npm install -g firebase-tools
firebase login
```

Create `.firebaserc` using your Firebase project ID (copy `.firebaserc.example` and replace the placeholder), then deploy:

```bash
firebase deploy
```

The included `firebase.json` deploys this folder as the website and publishes the included Firestore and Storage rules. Review the project ID and rules before deploying.

## What is included

- `index.html`: original home/gallery with booking form and admin navigation.
- `booking.js`: creates booking records and uploads optional image references.
- `admin.html` / `admin.js` / `admin.css`: admin sign-in, booking list, filters, status updates, payment tracking and photo viewing.
- `firebase-config.js`: your Firebase web configuration and business contact settings.
- `firebase-init.js`: Firebase app setup.
- `firestore.rules` and `storage.rules`: baseline access rules.

## WhatsApp behavior

WhatsApp notifications are **click-to-send** links. The customer can open WhatsApp after submitting a booking to message the business. From the admin dashboard, use WhatsApp to message a customer, or choose to open WhatsApp after saving a status/payment update. The website cannot silently send WhatsApp messages; automatic business-initiated notifications require the WhatsApp Business Platform and a server-side integration.

## Payment behavior

The dashboard records the total order amount and advance received, and calculates the remaining balance. It does not process online payments or verify UPI/bank transfers. Confirm payment receipt manually before updating the advance amount.

## Security notes

- Never upload a Firebase service-account JSON file or private server credentials to this static website.
- Firebase web API keys identify the project; Firestore and Storage security rules enforce data access.
- Use a unique, strong admin password and protect access to the Firebase console.
- Test the rules in Firebase Rules Playground before accepting live customer data.


## Fix included in this ZIP

- Corrected `firebase-init.js`: the previous version compared your real API key against itself, which always made `firebaseConfigured` false.
- Standardized `booking.js` Firebase module imports to SDK version `11.10.0`, matching `firebase-init.js` and `admin.js`.

Before going live, replace `youradmin@gmail.com` in `firebase-config.js` with your real admin email, and replace `YOUR_ADMIN_EMAIL@example.com` in both `firestore.rules` and `storage.rules` with that same email. Then publish both rules in Firebase Console.

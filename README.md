# Campora

A school and college ERP with LMS, built for Indian schools first, on a core that other industries can reuse later.

This is the first version: a clickable web app with sample data saved in the browser. There is no server yet.

## What works now

- Sign in with a one-time email code (shown on screen in this version); the account decides the role: group admin, principal, teacher, parent or student
- Editable level labels: each school picks Class, Standard, Grade, Semester or its own word
- Enquiries, admissions, student records with PEN and APAAR ID
- Fees with receipts and a sample online checkout (UPI, card, net banking)
- Attendance by day
- Transfer certificate and other certificate requests: parent requests, principal approves, the app signs it digitally (ECDSA P-256) and adds a QR code, and anyone can check it on the Verify page

## Folders

- `web/`: web app for schools, colleges and their staff
- `mobile/`: mobile app for parents and students (Expo, Android APK built by the Android app workflow)
- `server/`: the API on AWS Lambda
- `infra/`: the AWS setup (CDK), which also hosts the website and web app
- `site/`: the product website

## Run the web app

```bash
cd web
npm install
npm run dev
```

Without a `config.json` it runs on sample data in the browser. After a deploy, `/app/config.json` points it at the live server.

Sample accounts: `admin@gmail.com`, `principal@gmail.com` and `teacher@gmail.com`. The email decides the role. Parents and students use the mobile app.

## UI

Built with [Astryx](https://github.com/facebook/astryx) components (React 19), following the Hallmark and Unslop design rules: one accent colour, sentence case, no emoji, thin-line illustration.

## Next

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the scalable backend plan (5,000 people at once), payment gateway, bus tracking and mobile app.

## Server

The API is in `server/` and runs on AWS Lambda in Mumbai. Run its tests with `cd server && npm test`.

To deploy, add these secrets under the repo's Settings > Secrets and variables > Actions, then run **Deploy server** from the Actions tab:

- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`: an AWS user that can deploy
- `SES_FROM`: a sender email verified in Amazon SES (Mumbai), used for sign-in codes
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: optional, turns on online fee payment

On the first run, fill in the school name and the group admin's email to create the first school. The run prints `WebsiteUrl`: the website is there, and the web app is at `WebsiteUrl/app/`.

## Free hosting on GitHub Pages

The **GitHub Pages** workflow publishes the website at the root, the web app at `/app/` and the
mobile app's web version at `/m/`, on every push to `main`. It needs the repo to be public
(or a paid GitHub plan), and Pages set to "GitHub Actions" under Settings > Pages.
On Pages the apps use sample data; real sign-in codes and saved data come from the AWS server.

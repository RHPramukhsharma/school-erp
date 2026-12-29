# School ERP

A school and college ERP with LMS, built for Indian schools first, on a core that other industries can reuse later.

This is the first version: a clickable web app with sample data saved in the browser. There is no server yet.

## What works now

- Sign in by role (group admin, principal, teacher, parent, student) with a one-time email code (shown on screen in this version)
- Editable level labels: each school picks Class, Standard, Grade, Semester or its own word
- Enquiries, admissions, student records with PEN and APAAR ID
- Fees with receipts and a sample online checkout (UPI, card, net banking)
- Attendance by day
- Transfer certificate and other certificate requests: parent requests, principal approves, the app signs it digitally (ECDSA P-256) and adds a QR code, and anyone can check it on the Verify page
- English and Kannada navigation

## Run it

```bash
npm install
npm run dev
```

Sample accounts: `admin@`, `principal@`, `teacher@`, `parent@` and `student@sample.school`.

## UI

Built with [Astryx](https://github.com/facebook/astryx) components (React 19), following the Hallmark and Unslop design rules: one accent colour, sentence case, no emoji, thin-line illustration.

## Next

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the scalable backend plan (5,000 people at once), payment gateway, bus tracking and mobile app.

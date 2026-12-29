# Architecture for scale

Goal: 5,000 people using the app at the same moment without it going down, on web and mobile, with student data kept in India.

## Shape

The server is serverless: every part grows on its own under load and costs very little when nobody is using it.

| Layer | Choice | Why |
| --- | --- | --- |
| Web app (teachers, admins) | React + Astryx, static files on a CDN | Static files on a CDN don't go down under load |
| Mobile app (parents, students) | React Native (Expo), Android first, then iOS | One codebase, same API |
| API | One Node.js 22 Lambda function behind API Gateway (HTTP API) | Runs as many copies as traffic needs, across several data centres |
| Database | DynamoDB, on-demand, point-in-time recovery | No servers to size; handles thousands of requests a second |
| Tenancy | Every record is stored under its school (`SCHOOL#<id>`) and every request is checked against the user's role | One school can never read another's data |
| Sign-in | Cognito, one-time email codes (sent through Amazon SES) | No passwords to leak |
| Files | S3, private, signed short-lived links | Certificates and uploads never public |
| Certificate signing | AWS KMS key (ECDSA P-256) and a public `/verify/{id}` endpoint | Private key never leaves KMS; any school can check a TC by QR |
| Payments | Razorpay order plus signed webhook; receipt written once, in a transaction | No double receipts, no receipt without money |
| Traffic limits | API throttled at 1,000 requests a second (burst 2,000) | Caps cost if something goes wrong |
| Region | ap-south-1 (Mumbai) | Data stays in India |

Code: `server/` (API, tested with `npm test`), `infra/` (AWS CDK stack), `.github/workflows/deploy.yml` (deploy by hand from the Actions tab).

## Capacity estimate

These are planning estimates, to be confirmed by a load test.

- 5,000 people at once, about one request every 5 seconds each, is about 1,000 requests a second at peak.
- Lambda runs one copy per request in flight. At about 50 ms a request, 1,000 requests a second needs about 50 copies at once, within the usual limit of 1,000. New AWS accounts can start with a much lower limit, so request a raise in Service Quotas before going live.
- DynamoDB on-demand handles this without setup; the hottest item is a school's record, read on each request, and can be cached later if needed.
- The morning attendance rush and fee-due dates are the peaks to test.

## Staying up

- Lambda, API Gateway and DynamoDB run across several availability zones by default.
- DynamoDB point-in-time recovery for 35 days. Cross-region backup to Hyderabad comes before the first paid school.
- Alarms on error rate, response time and queue depth.
- Load test with k6 at 5,000 virtual users before each school goes live.

## Privacy (DPDP Rules 2025)

- Verifiable parental consent recorded before a child's data is used.
- Audit log of who viewed or changed each record.
- Data export and deletion per school on request.

## What the owner sets up

These need accounts in the owner's name and can't be created by Claude:

- AWS account (already used for Our Money) and the GitHub Actions deploy role
- Payment gateway merchant account with KYC (for example Razorpay)
- WhatsApp Business provider account and Meta template approval
- Google Play and Apple developer accounts

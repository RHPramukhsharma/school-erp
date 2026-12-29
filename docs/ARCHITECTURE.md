# Architecture for scale

Goal: 5,000 people using the app at the same moment without it going down, on web and mobile, with student data kept in India.

## Shape

| Layer | Choice | Why |
| --- | --- | --- |
| Web app (teachers, admins) | React + Astryx, static files on S3 + CloudFront | Static files on a CDN don't go down under load |
| Mobile app (parents, students) | React Native (Expo), Android first, then iOS | One codebase, shares API and logic with web |
| API | Node.js (Fastify) in containers on ECS Fargate behind a load balancer, in 2+ availability zones | Auto-scales from 2 to 10+ tasks on CPU and request count |
| Database | Aurora PostgreSQL Serverless v2, multi-AZ, with a read replica | Scales capacity up and down, fails over automatically |
| Tenancy | Every row carries `school_id`; Postgres row-level security | One school can never read another's data |
| Cache and rate limits | ElastiCache (Redis) | Takes repeat reads off the database |
| Sign-in | Cognito, email one-time codes | No passwords to leak |
| Files | S3 with signed, short-lived links | Certificates and uploads never public |
| Certificate signing | AWS KMS asymmetric key (ECDSA P-256), public verify endpoint | Private key never leaves KMS; any school can verify a TC by QR |
| Alerts | SQS queue, workers send push (FCM), email (SES), WhatsApp (via a WhatsApp Business provider) | Spikes are queued, not dropped |
| Bus tracking | Driver phone app sends GPS every 10 seconds over WebSocket; a geofence on the next stop triggers the parent alert | No extra hardware for schools |
| Payments | Razorpay (or Cashfree) checkout; receipts only after the signed webhook confirms; idempotency keys | No double charges, no receipt without money |
| Region | ap-south-1 (Mumbai), backups and disaster recovery to ap-south-2 (Hyderabad) | Data stays in India |

## Capacity estimate

These are planning estimates, to be confirmed by a load test.

- 5,000 people at once, about one request every 5 seconds each, is about 1,000 requests a second at peak.
- One 1 vCPU API container handles a few hundred simple requests a second, so 4 to 6 containers cover the peak with headroom; auto-scaling adds more.
- The morning attendance rush and fee-due dates are the peaks to test.

## Staying up

- At least two of everything (API containers, database instances) in different availability zones.
- Health checks replace failed containers automatically.
- Database point-in-time recovery for 35 days; daily snapshot copied to the second region.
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

// Lambda entry point behind API Gateway (HTTP API, payload v2).
import {handle} from './app.js';
import {dynamoStore} from './store-dynamo.js';
import {kmsSigner} from './signer-kms.js';
import {cognitoUsers} from './users-cognito.js';
import {razorpay} from './payments-razorpay.js';

const E = process.env;
const deps = {
  store: dynamoStore(E.TABLE),
  signer: kmsSigner(E.KMS_KEY_ID),
  users: cognitoUsers(E.USER_POOL_ID),
  payments: E.RAZORPAY_KEY_ID ? razorpay({keyId: E.RAZORPAY_KEY_ID, keySecret: E.RAZORPAY_KEY_SECRET, webhookSecret: E.RAZORPAY_WEBHOOK_SECRET}) : null,
  notify: async items => console.log(JSON.stringify({notify: items.length})), // push and WhatsApp workers come next
};

export async function main(event) {
  const raw = event.body ? (event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body) : '';
  let body = {};
  try {body = raw ? JSON.parse(raw) : {};} catch {return reply(400, {error: 'Body must be JSON'});}
  const claims = event.requestContext?.authorizer?.jwt?.claims;
  const r = await handle({method: event.requestContext.http.method, path: event.rawPath, query: event.queryStringParameters || {}, headers: event.headers || {}, body, rawBody: raw, email: claims?.email}, deps);
  return reply(r.status, r.body);
}
const reply = (statusCode, body) => ({statusCode, headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});

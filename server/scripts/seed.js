// Creates the first school and its group admin. Run once after the first deploy:
//   TABLE=... USER_POOL_ID=... node scripts/seed.js "Campus name" admin@example.com [web-slug] [standard|campus-plus]
// The slug gives the campus its own sign-in address (slug.your-domain or ?campus=slug). Campus Plus turns on white label.
import {dynamoStore} from '../src/store-dynamo.js';
import {cognitoUsers} from '../src/users-cognito.js';
const [name, email, slugArg, plan = 'standard'] = process.argv.slice(2);
if (!name || !email) {console.error('Usage: node scripts/seed.js "School name" admin-email'); process.exit(1);}
const store = dynamoStore(process.env.TABLE), users = cognitoUsers(process.env.USER_POOL_ID);
const id = 'SCH' + Date.now().toString(36).toUpperCase();
const slug = (slugArg || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
await store.putSchool({id, name, slug, plan: plan === 'campus-plus' ? 'campus-plus' : 'standard', levelWord: 'Class', levels: ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], sections: ['A', 'B']});
await store.putSlug({slug, schoolId: id});
await users.create(email.toLowerCase());
await store.putUser({email: email.toLowerCase(), role: 'group', schoolIds: [id]});
console.log('Campus', id, 'created as', slug, 'with group admin', email);

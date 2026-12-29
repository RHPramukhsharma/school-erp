// Creates the first school and its group admin. Run once after the first deploy:
//   TABLE=... USER_POOL_ID=... node scripts/seed.js "School name" admin@example.com
import {dynamoStore} from '../src/store-dynamo.js';
import {cognitoUsers} from '../src/users-cognito.js';
const [name, email] = process.argv.slice(2);
if (!name || !email) {console.error('Usage: node scripts/seed.js "School name" admin-email'); process.exit(1);}
const store = dynamoStore(process.env.TABLE), users = cognitoUsers(process.env.USER_POOL_ID);
const id = 'SCH' + Date.now().toString(36).toUpperCase();
await store.putSchool({id, name, levelWord: 'Class', levels: ['LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], sections: ['A', 'B']});
await users.create(email.toLowerCase());
await store.putUser({email: email.toLowerCase(), role: 'group', schoolIds: [id]});
console.log('School', id, 'created with group admin', email);

// One DynamoDB table. pk/sk layout:
//   USER#<email>        PROFILE          user profile and role
//   SCHOOL#<id>         META             school settings
//   SCHOOL#<id>         <TYPE>#<id>      STU, ENQ, DOC, PAY, ATT records
//   VERIFY#<docId>      META             public lookup for certificate checks
//   ORDER#<orderId>     META             payment gateway orders
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand, TransactWriteCommand} from '@aws-sdk/lib-dynamodb';

export function dynamoStore(TableName, client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {marshallOptions: {removeUndefinedValues: true}})) {
  const get = async (pk, sk) => (await client.send(new GetCommand({TableName, Key: {pk, sk}}))).Item?.data;
  const put = (pk, sk, data) => client.send(new PutCommand({TableName, Item: {pk, sk, data}}));
  return {
    getUser: e => get('USER#' + e, 'PROFILE'), putUser: u => put('USER#' + u.email, 'PROFILE', u),
    getSchool: id => get('SCHOOL#' + id, 'META'), putSchool: s => put('SCHOOL#' + s.id, 'META', s),
    get: (sid, type, id) => get('SCHOOL#' + sid, type + '#' + id),
    put: (sid, type, item) => put('SCHOOL#' + sid, type + '#' + item.id, item),
    async list(sid, type) {
      const out = []; let ExclusiveStartKey;
      do {
        const r = await client.send(new QueryCommand({TableName, KeyConditionExpression: 'pk = :p AND begins_with(sk, :s)', ExpressionAttributeValues: {':p': 'SCHOOL#' + sid, ':s': type + '#'}, ExclusiveStartKey}));
        out.push(...r.Items.map(i => i.data)); ExclusiveStartKey = r.LastEvaluatedKey;
      } while (ExclusiveStartKey);
      return out;
    },
    getSlug: slug => get('SLUG#' + slug, 'META'), putSlug: x => put('SLUG#' + x.slug, 'META', x),
    getVerify: id => get('VERIFY#' + id, 'META'), putVerify: v => put('VERIFY#' + v.id, 'META', v),
    getOrder: id => get('ORDER#' + id, 'META'), putOrder: o => put('ORDER#' + o.orderId, 'META', o),
    // Adds the receipt and raises the paid amount in one transaction; a repeat of the same receipt id is ignored.
    async applyPayment(sid, studentId, r) {
      try {
        await client.send(new TransactWriteCommand({TransactItems: [
          {Put: {TableName, Item: {pk: 'SCHOOL#' + sid, sk: 'PAY#' + r.id, data: {...r, studentId}}, ConditionExpression: 'attribute_not_exists(pk)'}},
          {Update: {TableName, Key: {pk: 'SCHOOL#' + sid, sk: 'STU#' + studentId}, UpdateExpression: 'SET #d.#p = #d.#p + :a', ExpressionAttributeNames: {'#d': 'data', '#p': 'paid'}, ExpressionAttributeValues: {':a': r.amt}}},
        ]}));
      } catch (e) {if (e.name !== 'TransactionCanceledException') throw e;}
    },
  };
}

// Adds a sign-in for a new user. Cognito then emails them a one-time code at each sign-in.
import {CognitoIdentityProviderClient, AdminCreateUserCommand} from '@aws-sdk/client-cognito-identity-provider';
export function cognitoUsers(UserPoolId, c = new CognitoIdentityProviderClient({})) {
  return {
    async create(email) {
      try {
        await c.send(new AdminCreateUserCommand({UserPoolId, Username: email, MessageAction: 'SUPPRESS', UserAttributes: [{Name: 'email', Value: email}, {Name: 'email_verified', Value: 'true'}]}));
      } catch (e) {if (e.name !== 'UsernameExistsException') throw e;}
    },
  };
}

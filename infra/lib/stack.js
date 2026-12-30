// Everything the API needs, in AWS Mumbai. Serverless: it costs little when idle and
// grows on its own under load (Lambda, DynamoDB on-demand, HTTP API).
import {Stack, Duration, RemovalPolicy, CfnOutput} from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigw from 'aws-cdk-lib/aws-apigatewayv2';
import {HttpLambdaIntegration} from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import {HttpJwtAuthorizer} from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import {fileURLToPath} from 'node:url';
const here = p => fileURLToPath(new URL(p, import.meta.url));

export class SchoolErpStack extends Stack {
  constructor(scope, id, props) {
    super(scope, id, props);
    const table = new dynamodb.Table(this, 'Data', {
      partitionKey: {name: 'pk', type: dynamodb.AttributeType.STRING}, sortKey: {name: 'sk', type: dynamodb.AttributeType.STRING},
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST, pointInTimeRecoverySpecification: {pointInTimeRecoveryEnabled: true},
      removalPolicy: RemovalPolicy.RETAIN,
    });
    // Sign-in by one-time email code, no passwords. Schools add users; nobody signs up alone.
    const pool = new cognito.UserPool(this, 'Users', {
      selfSignUpEnabled: false, signInAliases: {email: true}, featurePlan: cognito.FeaturePlan.ESSENTIALS,
      signInPolicy: {allowedFirstAuthFactors: {password: true, emailOtp: true}},
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY, removalPolicy: RemovalPolicy.RETAIN,
      // Email codes go out through Amazon SES from a sender address verified in your AWS account.
      ...(process.env.SES_FROM ? {email: cognito.UserPoolEmail.withSES({fromEmail: process.env.SES_FROM, fromName: 'Campora', sesRegion: 'ap-south-1', ...(process.env.SES_DOMAIN ? {sesVerifiedDomain: process.env.SES_DOMAIN} : {})})} : {}),
    });
    const client = pool.addClient('App', {authFlows: {user: true}, generateSecret: false, accessTokenValidity: Duration.hours(8), idTokenValidity: Duration.hours(8)});
    // Certificate signing key. The private half never leaves KMS.
    const key = new kms.Key(this, 'CertKey', {keySpec: kms.KeySpec.ECC_NIST_P256, keyUsage: kms.KeyUsage.SIGN_VERIFY, removalPolicy: RemovalPolicy.RETAIN, description: 'Signs school certificates'});
    const files = new s3.Bucket(this, 'Files', {blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, encryption: s3.BucketEncryption.S3_MANAGED, enforceSSL: true, removalPolicy: RemovalPolicy.RETAIN});

    const fn = new lambda.Function(this, 'Api', {
      runtime: lambda.Runtime.NODEJS_22_X, architecture: lambda.Architecture.ARM_64, memorySize: 512, timeout: Duration.seconds(10),
      handler: 'src/handler.main', code: lambda.Code.fromAsset(here('../../server'), {exclude: ['test', 'scripts']}),
      environment: {
        TABLE: table.tableName, USER_POOL_ID: pool.userPoolId, KMS_KEY_ID: key.keyId, FILES_BUCKET: files.bucketName,
        RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '', RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '', RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
      },
    });
    table.grantReadWriteData(fn); files.grantReadWrite(fn);
    key.grant(fn, 'kms:Sign', 'kms:Verify');
    pool.grant(fn, 'cognito-idp:AdminCreateUser');

    const auth = new HttpJwtAuthorizer('Jwt', `https://cognito-idp.${this.region}.amazonaws.com/${pool.userPoolId}`, {jwtAudience: [client.userPoolClientId]});
    const api = new apigw.HttpApi(this, 'Http', {corsPreflight: {allowOrigins: ['*'], allowHeaders: ['authorization', 'content-type'], allowMethods: [apigw.CorsHttpMethod.ANY]}});
    const integ = new HttpLambdaIntegration('ApiInt', fn);
    api.addRoutes({path: '/verify/{id}', methods: [apigw.HttpMethod.GET], integration: integ});
    api.addRoutes({path: '/payments/webhook', methods: [apigw.HttpMethod.POST], integration: integ});
    api.addRoutes({path: '/brand/{slug}', methods: [apigw.HttpMethod.GET], integration: integ});
    api.addRoutes({path: '/signup', methods: [apigw.HttpMethod.POST], integration: integ});
    api.addRoutes({path: '/{proxy+}', methods: [apigw.HttpMethod.GET, apigw.HttpMethod.POST, apigw.HttpMethod.PUT, apigw.HttpMethod.PATCH], integration: integ, authorizer: auth});
    // Stop runaway traffic before it costs money.
    const stage = api.defaultStage.node.defaultChild; stage.defaultRouteSettings = {throttlingBurstLimit: 2000, throttlingRateLimit: 1000};

    // Website at /, web app for institutions at /app/, served from a private bucket through CloudFront.
    // The website and apps are served from GitHub Pages. Set AWS_HOSTING=1 to also serve them from S3 and CloudFront
    // (a new AWS account must be verified by AWS Support before it can create CloudFront resources).
    if (process.env.AWS_HOSTING === '1') {
      const web = new s3.Bucket(this, 'Web', {blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL, enforceSSL: true, removalPolicy: RemovalPolicy.DESTROY, autoDeleteObjects: true});
      const dirIndex = new cloudfront.Function(this, 'DirIndex', {code: cloudfront.FunctionCode.fromInline("function handler(e){var r=e.request;if(r.uri.endsWith('/'))r.uri+='index.html';else if(!r.uri.includes('.'))r.uri+='/index.html';return r;}")});
      const cdn = new cloudfront.Distribution(this, 'Cdn', {
        defaultRootObject: 'index.html',
        defaultBehavior: {origin: origins.S3BucketOrigin.withOriginAccessControl(web), viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS, functionAssociations: [{function: dirIndex, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST}]},
      });
      new s3deploy.BucketDeployment(this, 'DeploySite', {sources: [s3deploy.Source.asset(here('../../site'))], destinationBucket: web, distribution: cdn, distributionPaths: ['/*'], prune: false});
      new s3deploy.BucketDeployment(this, 'DeployApp', {
        sources: [s3deploy.Source.asset(here('../../web/dist')), s3deploy.Source.jsonData('config.json', {apiUrl: api.apiEndpoint, clientId: client.userPoolClientId, region: this.region})],
        destinationBucket: web, destinationKeyPrefix: 'app/', distribution: cdn, distributionPaths: ['/app/*'],
      });

      new s3deploy.BucketDeployment(this, 'DeployMobileWeb', {
        sources: [s3deploy.Source.asset(here('../../mobile/dist-web')), s3deploy.Source.jsonData('config.json', {apiUrl: api.apiEndpoint, clientId: client.userPoolClientId, region: this.region})],
        destinationBucket: web, destinationKeyPrefix: 'm/', distribution: cdn, distributionPaths: ['/m/*'],
      });

      new CfnOutput(this, 'WebsiteUrl', {value: 'https://' + cdn.distributionDomainName});
    }
    new CfnOutput(this, 'ApiUrl', {value: api.apiEndpoint});
    new CfnOutput(this, 'UserPoolId', {value: pool.userPoolId});
    new CfnOutput(this, 'UserPoolClientId', {value: client.userPoolClientId});
    new CfnOutput(this, 'TableName', {value: table.tableName});
  }
}

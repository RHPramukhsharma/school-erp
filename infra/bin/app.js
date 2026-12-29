import {App} from 'aws-cdk-lib';
import {SchoolErpStack} from '../lib/stack.js';
const app = new App();
new SchoolErpStack(app, 'SchoolErp', {env: {region: 'ap-south-1', account: process.env.CDK_DEFAULT_ACCOUNT}});

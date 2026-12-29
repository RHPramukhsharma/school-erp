// Certificates are signed with an AWS KMS key (ECC_NIST_P256). The private key never leaves KMS.
import {KMSClient, SignCommand, VerifyCommand} from '@aws-sdk/client-kms';
export function kmsSigner(KeyId, kms = new KMSClient({})) {
  const msg = s => new TextEncoder().encode(s);
  return {
    async sign(body) {
      const r = await kms.send(new SignCommand({KeyId, Message: msg(body), MessageType: 'RAW', SigningAlgorithm: 'ECDSA_SHA_256'}));
      return Buffer.from(r.Signature).toString('base64url');
    },
    async verify(body, sig) {
      if (!sig) return false;
      try {
        const r = await kms.send(new VerifyCommand({KeyId, Message: msg(body), MessageType: 'RAW', Signature: Buffer.from(sig, 'base64url'), SigningAlgorithm: 'ECDSA_SHA_256'}));
        return !!r.SignatureValid;
      } catch (e) {if (e.name === 'KMSInvalidSignatureException') return false; throw e;}
    },
  };
}

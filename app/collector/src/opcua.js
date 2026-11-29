// Connexion OPC UA sécurisée, partagée par le collecteur et tools/browse.js.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  AttributeIds,
  MessageSecurityMode,
  OPCUACertificateManager,
  OPCUAClient,
  SecurityPolicy,
  UserTokenType,
} from 'node-opcua';

const APPLICATION_URI = 'urn:olm:collector';
const NAMESPACE_ARRAY = 'ns=0;i=2255';
const TRUMPF_NAMESPACE = 'http://trumpf.com/TRUMPF-Interfaces/';
const PKI_DIR = '/app/pki';

let certificates;

async function loadCertificates() {
  const manager = new OPCUACertificateManager({ rootFolder: PKI_DIR, automaticallyAcceptUnknownCertificate: false });
  await manager.initialize();
  const certificateFile = join(PKI_DIR, 'own', 'certs', 'client_certificate.pem');
  if (!existsSync(certificateFile)) {
    await manager.createSelfSignedCertificate({
      applicationUri: APPLICATION_URI,
      subject: '/CN=opc-ua-laser-monitoring',
      dns: ['localhost'],
      startDate: new Date(),
      validity: 3650,
      outputFile: certificateFile,
    });
  }
  return { manager, certificateFile };
}

function userIdentity() {
  const { OPCUA_USERNAME: userName, OPCUA_PASSWORD: password } = process.env;
  return userName ? { type: UserTokenType.UserName, userName, password } : { type: UserTokenType.Anonymous };
}

export async function connect() {
  const endpoint = process.env.OPCUA_ENDPOINT;
  if (!endpoint) throw new Error('OPCUA_ENDPOINT is not set');

  // Chargés une seule fois : le collecteur peut réessayer toute une nuit.
  certificates ??= await loadCertificates();
  const { manager, certificateFile } = certificates;
  const client = OPCUAClient.create({
    applicationName: 'opc-ua-laser-monitoring',
    applicationUri: APPLICATION_URI,
    securityMode: MessageSecurityMode.SignAndEncrypt,
    securityPolicy: SecurityPolicy.Basic256Sha256,
    clientCertificateManager: manager,
    certificateFile,
    privateKeyFile: manager.privateKey,
    // Le serveur annonce sa propre adresse, différente de celle qu'on joint.
    endpointMustExist: false,
    // La reconnexion est gérée par le collecteur.
    connectionStrategy: { maxRetry: 0 },
    // Détecte un serveur devenu muet sans fermeture de connexion.
    keepSessionAlive: true,
  });

  try {
    await client.connect(endpoint);
    const session = await client.createSession(userIdentity());
    const namespaces = (await session.read({ nodeId: NAMESPACE_ARRAY, attributeId: AttributeIds.Value })).value.value;
    // Le namespace réel peut être préfixé, d'où la comparaison par suffixe.
    const nsIndex = namespaces.findIndex((uri) => uri.endsWith(TRUMPF_NAMESPACE));
    if (nsIndex < 0) throw new Error(`TRUMPF namespace not found: ${namespaces.join(', ')}`);
    return { client, session, namespaces, nsIndex };
  } catch (err) {
    await client.disconnect();
    throw err;
  }
}

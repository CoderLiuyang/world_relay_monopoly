import * as anchor from "@coral-xyz/anchor";

export default async function deploy(provider: anchor.AnchorProvider) {
  console.log("Deploy placeholder for world_relay_monopoly");
  console.log("Provider:", provider.connection.rpcEndpoint);
}

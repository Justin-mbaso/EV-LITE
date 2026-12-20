import dns from "node:dns";

// Preloaded only in the isolated launcher's child processes after a failed system SRV check.
const selected=process.env.EVLITE_ISOLATED_DNS_SERVERS;
if(selected){
  if(process.env.MONGODB_DB!=="evliter_dev"||process.env.NODE_ENV!=="development"||selected!=="1.1.1.1,8.8.8.8")throw new Error("Isolated DNS configuration rejected");
  dns.setServers(selected.split(","));
}

// Production must receive explicit secrets; never serve with the legacy development fallback.
function validate(environment) {
  if (environment.NODE_ENV !== "production") throw new Error("Production startup requires NODE_ENV=production.");
  if (!/^mongodb(?:\+srv)?:\/\/\S+$/.test(environment.MONGODB_URI || "") || !environment.MONGODB_DB?.trim()) throw new Error("Production startup requires explicit MongoDB URI and database settings.");
  if (!environment.JWT_SECRET || environment.JWT_SECRET.length < 32 || /dev-secret|change-me|replace-with/i.test(environment.JWT_SECRET)) throw new Error("Production startup requires a strong externally configured JWT_SECRET of at least 32 characters.");
  if (environment.NODE_TLS_REJECT_UNAUTHORIZED === "0") throw new Error("Production startup rejects disabled TLS verification.");
  if (environment.DOTENV_CONFIG_OVERRIDE) throw new Error("Production startup rejects dotenv override of externally configured values.");
  const origins=environment.CORS_ORIGINS?.split(",").map(value=>value.trim()).filter(Boolean);
  if(!origins?.length||origins.some(value=>{try{const url=new URL(value);return url.protocol!=="https:"||url.origin!==value||Boolean(url.username||url.password)}catch{return true}}))throw new Error("Production startup requires explicit HTTPS CORS_ORIGINS.");
}

const args=process.argv.slice(2);
if(args.length===1&&args[0]==="--self-test"){
  const valid={NODE_ENV:"production",MONGODB_URI:"mongodb://example.invalid/",MONGODB_DB:"synthetic_configuration_test",JWT_SECRET:"synthetic-test-only-".repeat(3),CORS_ORIGINS:"https://frontend.example.invalid"};
  validate(valid);
  for(const invalid of [{...valid,NODE_ENV:"development"},{...valid,MONGODB_URI:""},{...valid,MONGODB_DB:""},{...valid,JWT_SECRET:""},{...valid,JWT_SECRET:"dev-secret-change-me"},{...valid,NODE_TLS_REJECT_UNAUTHORIZED:"0"},{...valid,DOTENV_CONFIG_OVERRIDE:"true"}]){
    let rejected=false;try{validate(invalid)}catch{rejected=true}if(!rejected)throw new Error("Production configuration guard self-test failed.");
  }
  for(const CORS_ORIGINS of ["","*","http://localhost:5175"]){let rejected=false;try{validate({...valid,CORS_ORIGINS})}catch{rejected=true}if(!rejected)throw new Error("Production CORS guard self-test failed.")}
  console.log("PASS: explicit production configuration accepted; ten unsafe configurations rejected; no database or provider request.");
}else{
  try{
    if(args.length&&!(args.length===1&&args[0]==="--check"))throw new Error("Supported option: --check. Server not started.");
    validate(process.env);
    if(args[0]==="--check")console.log("Production configuration validated; server not started.");
    else await import("../dist/index.js");
  }catch(error){console.error(error instanceof Error?error.message:"Production startup failed.");process.exitCode=1}
}

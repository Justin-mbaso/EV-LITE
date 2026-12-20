import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useMe, useUpdateProfile, useChangePassword } from "@/services/hooks/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Feedback } from "@/components/ui/feedback";
import { getErrorMessage } from "@/lib/utils";
export default function AccountPage() {
 const { logout } = useAuth(), query = useMe(), update = useUpdateProfile(), password = useChangePassword();
 const [name,setName] = useState<string | null>(null), [error,setError]=useState("");
 if (query.isPending) return <Feedback title="Loading your account" busy />;
 if (query.isError) return <Feedback title="Couldn’t load your account" onRetry={() => void query.refetch()} />;
 return <section className="consumer-page account-page"><h1>Account</h1><p>{query.data.email}</p>
 <form className="stack" onSubmit={e=>{e.preventDefault();setError("");void update.mutateAsync({name:name ?? query.data.name}).catch(e=>setError(getErrorMessage(e)))}}>
 <label>Name<Input value={name ?? query.data.name ?? ""} onChange={e=>setName(e.target.value)} required autoComplete="name" /></label>
 <Button disabled={update.isPending}>{update.isPending?"Saving…":"Save name"}</Button></form>
 <details><summary>Change password</summary><form className="stack" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget),form=e.currentTarget;setError("");void password.mutateAsync({currentPassword:String(f.get("current")),newPassword:String(f.get("new"))}).then(()=>form.reset()).catch(e=>setError(getErrorMessage(e)))}}>
 <label>Current password<Input name="current" type="password" required autoComplete="current-password" /></label><label>New password<Input name="new" type="password" minLength={8} required autoComplete="new-password" /></label><Button disabled={password.isPending}>Update password</Button></form></details>
 {error && <p role="alert">{error}</p>}
 <Button variant="secondary" onClick={()=>void logout()}>Sign out</Button></section>;
}

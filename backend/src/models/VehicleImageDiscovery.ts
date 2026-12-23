import mongoose, { Schema } from "mongoose";
interface DiscoveryRecord { _id: string; data: unknown; expiresAt: Date; }
const schema=new Schema<DiscoveryRecord>({_id:{type:String,required:true},data:Schema.Types.Mixed,expiresAt:{type:Date,required:true}},{autoCreate:false,autoIndex:false});
export const VehicleImageDiscovery=mongoose.models.VehicleImageDiscovery as mongoose.Model<DiscoveryRecord>||mongoose.model<DiscoveryRecord>("VehicleImageDiscovery",schema);
